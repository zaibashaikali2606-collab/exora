package com.exora.backend.controller;

import java.time.LocalDateTime;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.User;
import com.exora.backend.enums.Role;
import com.exora.backend.service.AuthService;
import com.exora.backend.service.AuthService.AuthenticatedUser;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final SecurityContextRepository securityContextRepository;
    private final SecurityContextHolderStrategy securityContextHolderStrategy =
        SecurityContextHolder.getContextHolderStrategy();

    public AuthController(
            AuthService authService,
            SecurityContextRepository securityContextRepository) {
        this.authService = authService;
        this.securityContextRepository = securityContextRepository;
    }

    @PostMapping({ "/register/student", "/register" })
    public ResponseEntity<RegisterResponse> registerStudent(
            @Valid @RequestBody StudentRegisterRequest request) {
        User createdUser = authService.registerStudent(
            request.fullName(),
            request.email(),
            request.password(),
            request.confirmPassword()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(RegisterResponse.from(createdUser));
    }

    @PostMapping("/login")
    public ResponseEntity<UserResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        Authentication authentication = authService.authenticateAccount(
            request.email(),
            request.password()
        );

        SecurityContext context = securityContextHolderStrategy.createEmptyContext();
        context.setAuthentication(authentication);
        securityContextHolderStrategy.setContext(context);

        if (httpRequest.getSession(false) != null) {
            httpRequest.changeSessionId();
        }

        securityContextRepository.saveContext(context, httpRequest, httpResponse);

        AuthenticatedUser account = (AuthenticatedUser) authentication.getPrincipal();
        return ResponseEntity.ok(UserResponse.from(account));
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> currentUser(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }

        Object principal = authentication.getPrincipal();
        if (principal instanceof AuthenticatedUser user) {
            return ResponseEntity.ok(UserResponse.from(user));
        }

        if (principal instanceof UserDetails userDetails) {
            Role role = resolveRole(userDetails);
            return ResponseEntity.ok(
                new UserResponse(null, userDetails.getUsername(), userDetails.getUsername(), role)
            );
        }

        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
    }

    private static Role resolveRole(UserDetails userDetails) {
        for (GrantedAuthority authority : userDetails.getAuthorities()) {
            String value = authority.getAuthority();
            if ("ROLE_ADMIN".equals(value)) {
                return Role.ADMIN;
            }
            if ("ROLE_TEACHER".equals(value)) {
                return Role.TEACHER;
            }
        }
        return Role.STUDENT;
    }

    public record StudentRegisterRequest(
        @NotBlank(message = "Full name is required.")
        @Size(max = 255, message = "Full name must be 255 characters or fewer.")
        String fullName,

        @NotBlank(message = "Email is required.")
        @Email(message = "Email must be a valid email address.")
        @Size(max = 255, message = "Email must be 255 characters or fewer.")
        String email,

        @NotBlank(message = "Password is required.")
        @Size(min = 8, max = 72, message = "Password must be between 8 and 72 characters.")
        String password,

        @NotBlank(message = "Password confirmation is required.")
        @Size(max = 72, message = "Password confirmation must be 72 characters or fewer.")
        String confirmPassword
    ) {
    }

    public record LoginRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Email must be a valid email address.")
        @Size(max = 255, message = "Email must be 255 characters or fewer.")
        String email,

        @NotBlank(message = "Password is required.")
        @Size(max = 72, message = "Password must be 72 characters or fewer.")
        String password
    ) {
    }

    public record UserResponse(
        Long id,
        String fullName,
        String email,
        Role role
    ) {
        public static UserResponse from(AuthenticatedUser account) {
            return new UserResponse(
                account.getId(),
                account.getFullName(),
                account.getEmail(),
                account.getRole()
            );
        }
    }

    public record RegisterResponse(
        Long id,
        String fullName,
        String email,
        Role role,
        LocalDateTime createdAt
    ) {
        public static RegisterResponse from(User user) {
            return new RegisterResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getCreatedAt()
            );
        }
    }
}
