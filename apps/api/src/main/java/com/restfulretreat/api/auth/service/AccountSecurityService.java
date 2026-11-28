package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.auth.dto.ChangePasswordRequest;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountSecurityService {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final SessionRevocationService sessionRevocationService;

    public AccountSecurityService(
            AppUserRepository appUserRepository,
            PasswordEncoder passwordEncoder,
            SessionRevocationService sessionRevocationService
    ) {
        this.appUserRepository = appUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.sessionRevocationService = sessionRevocationService;
    }

    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        AppUser user = appUserRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"
                ));

        if (user.getPasswordHash() == null
                || !passwordEncoder.matches(
                request.currentPassword(), user.getPasswordHash()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Current password is incorrect"
            );
        }

        if (passwordEncoder.matches(
                request.newPassword(), user.getPasswordHash()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "New password must be different from the current password"
            );
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        appUserRepository.saveAndFlush(user);

        // Revoke every active session so the old password cannot be used
        // alongside sessions that were authenticated before this change.
        sessionRevocationService.revokeAllSessions(user.getEmail());
    }
}
