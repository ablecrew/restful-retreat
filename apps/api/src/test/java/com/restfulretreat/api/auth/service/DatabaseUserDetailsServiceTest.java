package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.users.repository.UserRoleRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DatabaseUserDetailsServiceTest {

    private final AppUserRepository appUserRepository =
            mock(AppUserRepository.class);
    private final UserRoleRepository userRoleRepository =
            mock(UserRoleRepository.class);

    private final DatabaseUserDetailsService service =
            new DatabaseUserDetailsService(
                    appUserRepository,
                    userRoleRepository
            );

    @Test
    void unverifiedActiveUserIsNotEnabledForAuthentication() {
        AppUser user = user(true, false);
        when(appUserRepository.findByEmail("guest@example.com"))
                .thenReturn(Optional.of(user));
        when(userRoleRepository.findByUser_Id(user.getId()))
                .thenReturn(java.util.List.of());

        UserDetails details = service.loadUserByUsername("guest@example.com");

        assertFalse(details.isEnabled());
    }

    @Test
    void verifiedActiveUserCanAuthenticate() {
        AppUser user = user(true, true);
        when(appUserRepository.findByEmail("guest@example.com"))
                .thenReturn(Optional.of(user));
        when(userRoleRepository.findByUser_Id(user.getId()))
                .thenReturn(java.util.List.of());

        UserDetails details = service.loadUserByUsername("guest@example.com");

        assertTrue(details.isEnabled());
    }

    @Test
    void inactiveVerifiedUserRemainsDisabled() {
        AppUser user = user(false, true);
        when(appUserRepository.findByEmail("guest@example.com"))
                .thenReturn(Optional.of(user));
        when(userRoleRepository.findByUser_Id(user.getId()))
                .thenReturn(java.util.List.of());

        UserDetails details = service.loadUserByUsername("guest@example.com");

        assertFalse(details.isEnabled());
    }

    private AppUser user(boolean active, boolean emailVerified) {
        AppUser user = new AppUser(
                "guest@example.com",
                "$2a$10$hashed-password",
                "Test",
                "Guest"
        );
        user.setActive(active);
        user.setEmailVerified(emailVerified);
        return user;
    }
}
