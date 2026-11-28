
package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.auth.dto.RegisterRequest;
import com.restfulretreat.api.auth.dto.RegisterResponse;
import com.restfulretreat.api.auth.entity.AuthTokenPurpose;
import com.restfulretreat.api.notifications.service.AuthEmailPayloadEncryptionService;
import com.restfulretreat.api.notifications.service.NotificationService;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.entity.Role;
import com.restfulretreat.api.users.entity.UserRole;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.users.repository.RoleRepository;
import com.restfulretreat.api.users.repository.UserRoleRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {

    private static final String VERIFICATION_EMAIL_SUBJECT =
            "Verify your Restful Retreat email address";

    private final AppUserRepository appUserRepository;
    private final RoleRepository roleRepository;
    private final UserRoleRepository userRoleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthActionTokenService authActionTokenService;
    private final AuthEmailPayloadEncryptionService encryptionService;
    private final NotificationService notificationService;
    private final String frontendBaseUrl;

    public AuthService(
            AppUserRepository appUserRepository,
            RoleRepository roleRepository,
            UserRoleRepository userRoleRepository,
            PasswordEncoder passwordEncoder,
            AuthActionTokenService authActionTokenService,
            AuthEmailPayloadEncryptionService encryptionService,
            NotificationService notificationService,
            @Value("${app.frontend.base-url:http://localhost:3000}")
            String frontendBaseUrl
    ) {
        this.appUserRepository = appUserRepository;
        this.roleRepository = roleRepository;
        this.userRoleRepository = userRoleRepository;
        this.passwordEncoder = passwordEncoder;
        this.authActionTokenService = authActionTokenService;
        this.encryptionService = encryptionService;
        this.notificationService = notificationService;
        this.frontendBaseUrl = frontendBaseUrl.replaceAll("/+$", "");
    }

    @Transactional
    public RegisterResponse register(RegisterRequest request) {

        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        if (appUserRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An account with this email already exists"
            );
        }

        Role guestRole = roleRepository.findByName("GUEST")
                .orElseThrow(() ->
                        new IllegalStateException(
                                "The GUEST role is missing from the database"
                        )
                );

        AppUser user = new AppUser(
                email,
                passwordEncoder.encode(request.password()),
                request.firstName().trim(),
                request.lastName().trim()
        );

        if (request.phoneNumber() != null
                && !request.phoneNumber().isBlank()) {
            user.setPhoneNumber(request.phoneNumber().trim());
        }

        user.setActive(true);
        user.setEmailVerified(false);

        AppUser savedUser = appUserRepository.saveAndFlush(user);

        UserRole userRole = new UserRole(savedUser, guestRole);
        userRoleRepository.save(userRole);

        // Generate a raw verification token.
        // Only its SHA-256 hash is stored in the database.
        String rawToken = authActionTokenService.issueToken(
                savedUser.getId(),
                AuthTokenPurpose.EMAIL_VERIFICATION
        );

        String verificationUrl = UriComponentsBuilder
                .fromUriString(frontendBaseUrl)
                .path("/verify-email")
                .queryParam("token", rawToken)
                .build()
                .encode()
                .toUriString();

        String emailBody = """
                Hello %s,

                Thank you for registering with Restful Retreat.

                Please verify your email address by clicking the link below:

                %s

                If you did not create this account, you can safely ignore
                this email.

                Thank you,
                The Restful Retreat Team
                """.formatted(
                savedUser.getFirstName(),
                verificationUrl
        );

        // Encrypt the complete email body before storing it.
        String encryptedPayload = encryptionService.encrypt(emailBody);

        // Use a unique event key for this verification-email delivery.
        // Never include the raw verification token in the event key.
        String eventKey = "EMAIL_VERIFICATION:"
                + savedUser.getId()
                + ":"
                + UUID.randomUUID();

        notificationService.queueAuthenticationEmail(
                eventKey,
                "GUEST",
                savedUser.getId(),
                savedUser.getEmail(),
                VERIFICATION_EMAIL_SUBJECT,
                encryptedPayload
        );

        return new RegisterResponse(
                savedUser.getId(),
                savedUser.getEmail(),
                savedUser.getFirstName(),
                savedUser.getLastName(),
                guestRole.getName()
        );
    }
}
