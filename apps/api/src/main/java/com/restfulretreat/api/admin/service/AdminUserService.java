package com.restfulretreat.api.admin.service;

import com.restfulretreat.api.admin.dto.AdminUserResponse;
import com.restfulretreat.api.admin.dto.UpdateUserRolesRequest;
import com.restfulretreat.api.admin.dto.UpdateUserStatusRequest;
import com.restfulretreat.api.admin.entity.AdminAuditLog;
import com.restfulretreat.api.admin.repository.AdminAuditLogRepository;
import com.restfulretreat.api.auth.service.SessionRevocationService;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.entity.Role;
import com.restfulretreat.api.users.entity.UserRole;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Expression;
import java.util.ArrayList;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.users.repository.RoleRepository;
import com.restfulretreat.api.users.repository.UserRoleRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AdminUserService {

    private static final Set<String> ALLOWED_ROLES = Set.of("GUEST", "OWNER", "ADMIN", "SUPER_ADMIN");

    private final AppUserRepository users;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;
    private final AdminAuditLogRepository auditLogs;
    private final SessionRevocationService sessionRevocationService;

    public AdminUserService(AppUserRepository users, RoleRepository roles,
                            UserRoleRepository userRoles, AdminAuditLogRepository auditLogs,
                            SessionRevocationService sessionRevocationService) {
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
        this.auditLogs = auditLogs;
        this.sessionRevocationService = sessionRevocationService;
    }

    @Transactional(readOnly = true)
    public Page<AdminUserResponse> listUsers(String search, Boolean active,
                                             Boolean emailVerified, String role,
                                             Pageable pageable) {
        String normalizedRole = normalizeOptionalRole(role);
        String normalizedSearch = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

        // Build only the predicates requested by the caller. This avoids nullable
        // JPQL parameters in LOWER()/CONCAT() expressions, which PostgreSQL can
        // otherwise receive with an incorrect inferred JDBC type (bytea).
        Specification<AppUser> specification = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (!normalizedSearch.isEmpty()) {
                String pattern = "%" + normalizedSearch + "%";
                Predicate emailMatch = cb.like(cb.lower(root.<String>get("email")), pattern);
                Predicate firstNameMatch = cb.like(cb.lower(root.<String>get("firstName")), pattern);
                Predicate lastNameMatch = cb.like(cb.lower(root.<String>get("lastName")), pattern);
                Expression<String> fullName = cb.concat(
                        cb.concat(root.<String>get("firstName"), " "),
                        root.<String>get("lastName"));
                Predicate fullNameMatch = cb.like(cb.lower(fullName), pattern);
                predicates.add(cb.or(emailMatch, firstNameMatch, lastNameMatch, fullNameMatch));
            }

            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (emailVerified != null) {
                predicates.add(cb.equal(root.get("emailVerified"), emailVerified));
            }
            if (normalizedRole != null) {
                jakarta.persistence.criteria.Subquery<Integer> roleQuery = query.subquery(Integer.class);
                jakarta.persistence.criteria.Root<UserRole> userRole = roleQuery.from(UserRole.class);
                roleQuery.select(cb.literal(1));
                roleQuery.where(
                        cb.equal(userRole.get("user").get("id"), root.get("id")),
                        cb.equal(userRole.get("role").get("name"), normalizedRole));
                predicates.add(cb.exists(roleQuery));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<AppUser> userPage = users.findAll(specification, pageable);
        List<UUID> userIds = userPage.getContent().stream()
                .map(AppUser::getId)
                .toList();

        // Fetch all roles for the current page at once instead of issuing one
        // role query per user while mapping the response (the N+1 problem).
        Map<UUID, List<String>> rolesByUserId = userIds.isEmpty()
                ? Map.of()
                : userRoles.findAllByUserIdsWithRole(userIds).stream()
                .collect(Collectors.groupingBy(
                        userRole -> userRole.getUser().getId(),
                        Collectors.mapping(
                                userRole -> userRole.getRole().getName(),
                                Collectors.collectingAndThen(
                                        Collectors.toList(),
                                        names -> names.stream().sorted().toList()
                                )
                        )
                ));

        return userPage.map(user -> toResponse(
                user,
                rolesByUserId.getOrDefault(user.getId(), List.of())
        ));
    }

    @Transactional(readOnly = true)
    public AdminUserResponse getUser(UUID id) {
        return toResponse(findUser(id));
    }

    @Transactional
    public AdminUserResponse updateRoles(UUID id, UpdateUserRolesRequest request,
                                         String actorEmail) {
        if (request.addRoles() == null || request.removeRoles() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Both addRoles and removeRoles are required; use empty arrays when unchanged");
        }

        Set<String> add = normalizeRoles(request.addRoles());
        Set<String> remove = normalizeRoles(request.removeRoles());
        if (add.stream().anyMatch(remove::contains)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A role cannot be added and removed in the same request");
        }

        // Lock the ADMIN role row first so concurrent administrator removals serialize.
        roles.findByNameForUpdate("ADMIN")
                .orElseThrow(() -> new IllegalStateException("ADMIN role is missing"));
        roles.findByNameForUpdate("SUPER_ADMIN")
                .orElseThrow(() -> new IllegalStateException("SUPER_ADMIN role is missing"));
        AppUser user = users.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (remove.contains("SUPER_ADMIN") && userRoles.existsByUser_IdAndRole_Name(id, "SUPER_ADMIN")
                && userRoles.countByRole_Name("SUPER_ADMIN") <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The last super administrator role cannot be removed.");
        }
        if (remove.contains("SUPER_ADMIN") && user.getEmail().equalsIgnoreCase(actorEmail)
                && userRoles.countByRole_Name("SUPER_ADMIN") <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "You cannot remove your own last super administrator access.");
        }

        if (remove.contains("ADMIN") && userRoles.existsByUser_IdAndRole_Name(id, "ADMIN")) {
            if (user.getEmail().equalsIgnoreCase(actorEmail)
                    && userRoles.countByRole_Name("ADMIN") <= 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "You cannot remove your own last administrator access");
            }
            if (userRoles.countByRole_Name("ADMIN") <= 1
                    && userRoles.countByRole_Name("SUPER_ADMIN") <= 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "At least one privileged platform administrator must remain");
            }
        }

        for (String roleName : add) {
            Role role = roles.findByName(roleName)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Unknown role: " + roleName));
            if (!userRoles.existsByUser_IdAndRole_Name(id, roleName)) {
                userRoles.save(new UserRole(user, role));
            }
        }
        for (String roleName : remove) {
            userRoles.deleteByUser_IdAndRole_Name(id, roleName);
        }

        auditLogs.save(new AdminAuditLog(actorEmail, "USER_ROLES_UPDATED", "USER", id,
                "Added=" + add + "; removed=" + remove));
        if (!add.isEmpty() || !remove.isEmpty()) {
            revokeSessionsAfterCommit(user.getEmail());
        }
        return toResponse(user);
    }

    @Transactional
    public AdminUserResponse updateStatus(UUID id, UpdateUserStatusRequest request,
                                          String actorEmail, boolean actorIsSuperAdmin) {
        if (request.active() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "active is required");
        }
        if (!request.active()) {
            roles.findByNameForUpdate("ADMIN")
                    .orElseThrow(() -> new IllegalStateException("ADMIN role is missing"));
        }
        AppUser user = users.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (userRoles.existsByUser_IdAndRole_Name(id, "SUPER_ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Super administrator accounts are protected from status changes.");
        }
        if (userRoles.existsByUser_IdAndRole_Name(id, "ADMIN") && !actorIsSuperAdmin) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the super administrator can change an administrator account status.");
        }
        if (!request.active() && user.getEmail().equalsIgnoreCase(actorEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "You cannot deactivate your own account");
        }
        if (!request.active() && user.isActive()
                && userRoles.existsByUser_IdAndRole_Name(id, "ADMIN")
                && users.countActiveAdmins() <= 1
                && userRoles.countByRole_Name("SUPER_ADMIN") <= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "At least one active privileged platform administrator must remain");
        }
        user.setActive(request.active());
        String reason = request.reason() == null ? "" : request.reason().trim();
        auditLogs.save(new AdminAuditLog(actorEmail,
                request.active() ? "USER_ACTIVATED" : "USER_DEACTIVATED",
                "USER", id, reason));
        if (!request.active()) {
            revokeSessionsAfterCommit(user.getEmail());
        }
        return toResponse(user);
    }

    private void revokeSessionsAfterCommit(String email) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                sessionRevocationService.revokeAllSessions(email);
            }
        });
    }

    private AppUser findUser(UUID id) {
        return users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private AdminUserResponse toResponse(AppUser user) {
        List<String> assignedRoles = userRoles.findByUser_Id(user.getId()).stream()
                .map(ur -> ur.getRole().getName())
                .sorted()
                .toList();
        return toResponse(user, assignedRoles);
    }

    private AdminUserResponse toResponse(AppUser user, List<String> assignedRoles) {
        return new AdminUserResponse(user.getId(), user.getEmail(), user.getFirstName(),
                user.getLastName(), user.getPhoneNumber(), user.isActive(),
                user.isEmailVerified(), assignedRoles, user.getCreatedAt(), user.getUpdatedAt());
    }

    private String normalizeOptionalRole(String role) {
        if (role == null || role.isBlank()) return null;
        String value = role.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_ROLES.contains(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported role filter");
        }
        return value;
    }

    private Set<String> normalizeRoles(Set<String> values) {
        return values.stream().map(value -> value == null ? "" : value.trim().toUpperCase(Locale.ROOT))
                .peek(value -> {
                    if (!ALLOWED_ROLES.contains(value)) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                "Unsupported role: " + value);
                    }
                }).collect(Collectors.toSet());
    }
}
