package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.users.repository.UserRoleRepository;

import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class DatabaseUserDetailsService implements UserDetailsService {

    private final AppUserRepository appUserRepository;
    private final UserRoleRepository userRoleRepository;

    public DatabaseUserDetailsService(
            AppUserRepository appUserRepository,
            UserRoleRepository userRoleRepository
    ) {
        this.appUserRepository = appUserRepository;
        this.userRoleRepository = userRoleRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) {

        AppUser appUser = appUserRepository
                .findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() ->
                        new UsernameNotFoundException(
                                "Invalid email or password"
                        )
                );

        var authorities = userRoleRepository
                .findByUser_Id(appUser.getId())
                .stream()
                .map(userRole ->
                        "ROLE_" + userRole.getRole().getName()
                )
                .toList();

        return User.withUsername(appUser.getEmail())
                .password(appUser.getPasswordHash())
                .authorities(authorities.toArray(String[]::new))
                .disabled(!appUser.isActive() || !appUser.isEmailVerified())
                .build();
    }
}