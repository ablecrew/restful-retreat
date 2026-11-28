package com.restfulretreat.api.auth.service;

import com.restfulretreat.api.auth.entity.AuthActionToken;
import com.restfulretreat.api.auth.entity.AuthTokenPurpose;
import com.restfulretreat.api.users.entity.AppUser;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EmailVerificationService {

    private final AuthActionTokenService tokenService;

    public EmailVerificationService(AuthActionTokenService tokenService) {
        this.tokenService = tokenService;
    }

    @Transactional
    public void verifyEmail(String rawToken) {
        AuthActionToken token;

        try {
            token = tokenService.findUsableToken(
                    rawToken,
                    AuthTokenPurpose.EMAIL_VERIFICATION
            );
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The verification link is invalid or has expired"
            );
        }

        AppUser user = token.getUser();

        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
        }

        tokenService.consume(token);
    }
}