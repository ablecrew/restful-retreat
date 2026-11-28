
package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.auth.dto.AuthMeResponse;
import com.restfulretreat.api.auth.dto.UpdateProfileRequest;
import com.restfulretreat.api.users.entity.AppUser;
import com.restfulretreat.api.users.repository.AppUserRepository;
import com.restfulretreat.api.users.repository.UserRoleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class AuthMeService {

    private final AppUserRepository appUserRepository;
    private final UserRoleRepository userRoleRepository;

    public AuthMeService(
            AppUserRepository appUserRepository,
            UserRoleRepository userRoleRepository
    ) {
        this.appUserRepository = appUserRepository;
        this.userRoleRepository = userRoleRepository;
    }

    @Transactional(readOnly = true)
    public AuthMeResponse getCurrentUser(String email) {
        AppUser user = appUserRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        List<String> roles = userRoleRepository
                .findByUser_Id(user.getId())
                .stream()
                .map(userRole -> userRole.getRole().getName())
                .toList();

        return new AuthMeResponse(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getPhoneNumber(),
                roles,
                user.isEmailVerified(),
                user.getCreatedAt()
        );
    }
    @Transactional
    public AuthMeResponse updateCurrentUser(String email, UpdateProfileRequest request) {
        AppUser user = appUserRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        String phoneNumber = request.phoneNumber();
        user.setPhoneNumber(
                phoneNumber == null || phoneNumber.isBlank()
                        ? null
                        : phoneNumber.trim()
        );

        appUserRepository.saveAndFlush(user);
        return getCurrentUser(user.getEmail());
    }

}
