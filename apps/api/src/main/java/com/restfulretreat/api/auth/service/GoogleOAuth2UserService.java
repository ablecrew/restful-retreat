package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.entity.Role;
import com.restfulretreat.api.users.entity.UserRole;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.users.repository.RoleRepository;
import com.restfulretreat.api.users.repository.UserRoleRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Allows any Google identity with a Google-verified email to sign in.
 * New Google identities become GUEST accounts. Existing account roles are
 * preserved; Google sign-in never grants or changes privileged roles.
 */
@Service
public class GoogleOAuth2UserService extends DefaultOAuth2UserService {
    private final AppUserRepository users;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;

    public GoogleOAuth2UserService(
            AppUserRepository users,
            RoleRepository roles,
            UserRoleRepository userRoles
    ) {
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
    }

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest request) {
        OAuth2User google = super.loadUser(request);

        Object rawEmail = google.getAttribute("email");
        Boolean emailVerified = google.getAttribute("email_verified");
        if (rawEmail == null || !Boolean.TRUE.equals(emailVerified)) {
            throw denied("Google must confirm your email address before you can sign in.");
        }

        String email = rawEmail.toString().trim().toLowerCase(Locale.ROOT);
        if (email.isBlank()) {
            throw denied("Google did not provide a valid email address.");
        }

        AppUser account = users.findByEmail(email).orElseGet(() -> createGuestAccount(google, email));
        if (!account.isActive()) {
            throw denied("This Restful Retreat account has been disabled. Contact support for assistance.");
        }

        // Google has independently verified control of this same email address.
        if (!account.isEmailVerified()) {
            account.setEmailVerified(true);
            account = users.save(account);
        }

        Set<SimpleGrantedAuthority> authorities = userRoles.findByUser_Id(account.getId()).stream()
                .map(link -> new SimpleGrantedAuthority("ROLE_" + link.getRole().getName()))
                .collect(Collectors.toSet());

        Map<String, Object> attributes = new HashMap<>(google.getAttributes());
        attributes.put("email", email);
        return new DefaultOAuth2User(authorities, attributes, "email");
    }

    private AppUser createGuestAccount(OAuth2User google, String email) {
        Role guestRole = roles.findByName("GUEST")
                .orElseThrow(() -> new IllegalStateException("The GUEST role is missing from the database"));

        String fullName = attributeAsString(google, "name");
        String firstName = attributeAsString(google, "given_name");
        String lastName = attributeAsString(google, "family_name");
        if (firstName == null || firstName.isBlank()) {
            String[] parts = fullName == null ? new String[0] : fullName.trim().split("\\s+", 2);
            firstName = parts.length > 0 && !parts[0].isBlank() ? parts[0] : "Guest";
            if ((lastName == null || lastName.isBlank()) && parts.length > 1) {
                lastName = parts[1];
            }
        }
        if (lastName == null || lastName.isBlank()) {
            lastName = "";
        }

        AppUser newAccount = new AppUser(email, null, firstName.trim(), lastName.trim());
        newAccount.setActive(true);
        newAccount.setEmailVerified(true);
        AppUser saved = users.saveAndFlush(newAccount);
        userRoles.save(new UserRole(saved, guestRole));
        return saved;
    }

    private String attributeAsString(OAuth2User user, String key) {
        Object value = user.getAttribute(key);
        return value == null ? null : value.toString();
    }

    private OAuth2AuthenticationException denied(String message) {
        return new OAuth2AuthenticationException(new OAuth2Error("access_denied"), message);
    }
}
