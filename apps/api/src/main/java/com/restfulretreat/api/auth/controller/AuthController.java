package com.restfulretreat.api.auth.controller;

import com.restfulretreat.api.auth.dto.AuthMeResponse;
import com.restfulretreat.api.auth.dto.AuthActionResponse;
import com.restfulretreat.api.auth.dto.EmailRequest;
import com.restfulretreat.api.auth.dto.ResetPasswordRequest;
import com.restfulretreat.api.auth.dto.ChangePasswordRequest;
import com.restfulretreat.api.auth.dto.UpdateProfileRequest;
import com.restfulretreat.api.auth.dto.CsrfResponse;
import com.restfulretreat.api.auth.dto.LoginRequest;
import com.restfulretreat.api.auth.dto.RegisterRequest;
import com.restfulretreat.api.auth.dto.RegisterResponse;
import com.restfulretreat.api.auth.dto.VerifyEmailRequest;
import com.restfulretreat.api.auth.service.AccountSecurityService;
import com.restfulretreat.api.auth.service.AuthMeService;
import com.restfulretreat.api.auth.service.AuthRecoveryService;
import com.restfulretreat.api.auth.service.AuthService;
import com.restfulretreat.api.auth.service.EmailVerificationService;
import com.restfulretreat.api.auth.service.SessionAuthenticationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthMeService authMeService;
    private final AccountSecurityService accountSecurityService;
    private final EmailVerificationService emailVerificationService;
    private final SessionAuthenticationService sessionAuthenticationService;
    private final AuthRecoveryService authRecoveryService;

    public AuthController(
            AuthService authService,
            AuthMeService authMeService,
            AccountSecurityService accountSecurityService,
            EmailVerificationService emailVerificationService,
            SessionAuthenticationService sessionAuthenticationService,
            AuthRecoveryService authRecoveryService
    ) {
        this.authService = authService;
        this.authMeService = authMeService;
        this.accountSecurityService = accountSecurityService;
        this.emailVerificationService = emailVerificationService;
        this.sessionAuthenticationService = sessionAuthenticationService;
        this.authRecoveryService = authRecoveryService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public RegisterResponse register(
            @Valid @RequestBody RegisterRequest request
    ) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthMeResponse login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        Authentication authentication = sessionAuthenticationService.login(
                request,
                servletRequest,
                servletResponse
        );

        return authMeService.getCurrentUser(authentication.getName());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        sessionAuthenticationService.logout(
                servletRequest,
                servletResponse
        );
    }

    @GetMapping("/csrf")
    public CsrfResponse csrf(CsrfToken csrfToken) {
        // Accessing the token forces Spring Security to issue the CSRF cookie.
        return new CsrfResponse(csrfToken.getToken());
    }

    @PostMapping("/email/verify")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void verifyEmail(
            @Valid @RequestBody VerifyEmailRequest request
    ) {
        emailVerificationService.verifyEmail(request.token());
    }

    @PostMapping("/email/resend")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public AuthActionResponse resendVerificationEmail(
            @Valid @RequestBody EmailRequest request
    ) {
        return new AuthActionResponse(
                authRecoveryService.resendVerificationEmail(request.email())
        );
    }

    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public AuthActionResponse forgotPassword(
            @Valid @RequestBody EmailRequest request
    ) {
        return new AuthActionResponse(
                authRecoveryService.requestPasswordReset(request.email())
        );
    }

    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(
            @Valid @RequestBody ResetPasswordRequest request
    ) {
        authRecoveryService.resetPassword(request);
    }

    @GetMapping("/me")
    public AuthMeResponse me(Authentication authentication) {
        return authMeService.getCurrentUser(authentication.getName());
    }

    @PutMapping("/me")
    public AuthMeResponse updateMe(
            Authentication authentication,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return authMeService.updateCurrentUser(authentication.getName(), request);
    }

    @PostMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(
            Authentication authentication,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        accountSecurityService.changePassword(authentication.getName(), request);

        // Password changes revoke all sessions, including this one.
        // End the current servlet session and clear the local security context too.
        sessionAuthenticationService.logout(servletRequest, servletResponse);
    }
}
