package com.exora.backend.service;

import java.io.Serializable;
import java.util.Collection;
import java.util.List;
import java.util.Locale;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.CredentialsContainer;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.exora.backend.entity.User;
import com.exora.backend.enums.Role;
import com.exora.backend.repository.UserRepository;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager accountAuthenticationManager;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;

        DaoAuthenticationProvider provider =
            new DaoAuthenticationProvider(this::loadAccountByEmail);
        provider.setPasswordEncoder(passwordEncoder);
        this.accountAuthenticationManager = new ProviderManager(provider);
    }

    @Transactional
    public User registerStudent(
            String fullName,
            String email,
            String password,
            String confirmPassword) {
        if (confirmPassword == null || confirmPassword.isBlank()) {
            throw new IllegalArgumentException("Password confirmation is required.");
        }
        if (password == null || !password.equals(confirmPassword)) {
            throw new IllegalArgumentException("Passwords do not match.");
        }
        return registerAccount(fullName, email, password, Role.STUDENT);
    }

    @Transactional
    public User createTeacher(String fullName, String email, String initialPassword) {
        return registerAccount(fullName, email, initialPassword, Role.TEACHER);
    }

    @Transactional(readOnly = true)
    public List<User> getTeachers() {
        return userRepository.findAllByRoleOrderByCreatedAtDesc(Role.TEACHER);
    }

    private User registerAccount(
            String fullName,
            String email,
            String password,
            Role role) {

        String normalizedFullName = fullName == null ? "" : fullName.trim();
        String normalizedEmail = normalizeEmail(email);

        if (normalizedFullName.isEmpty()
                || normalizedEmail.isEmpty()
                || password == null
                || password.isBlank()) {
            throw new IllegalArgumentException(
                "Full name, email, and password are required."
            );
        }

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new EmailAlreadyExistsException(
                "An account with this email already exists."
            );
        }

        User user = new User();
        user.setFullName(normalizedFullName);
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);

        return userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public Authentication authenticateAccount(String email, String password) {
        String normalizedEmail = normalizeEmail(email);
        if (normalizedEmail.isEmpty() || password == null || password.isBlank()) {
            throw new BadCredentialsException("Invalid email or password.");
        }

        return accountAuthenticationManager.authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated(
                normalizedEmail,
                password
            )
        );
    }

    private UserDetails loadAccountByEmail(String email) {
        String normalizedEmail = normalizeEmail(email);
        if (normalizedEmail.isEmpty()) {
            throw new UsernameNotFoundException("Invalid email or password.");
        }

        User user = userRepository.findByEmail(normalizedEmail)
            .orElseThrow(() ->
                new UsernameNotFoundException("Invalid email or password.")
            );

        return new AuthenticatedUser(user);
    }

    public static String normalizeEmail(String email) {
        return email == null
            ? ""
            : email.trim().toLowerCase(Locale.ROOT);
    }

    /**
     * Serializable authenticated user principal stored in the server HTTP session.
     */
    public static final class AuthenticatedUser
            implements UserDetails, CredentialsContainer, Serializable {

        private static final long serialVersionUID = 1L;

        private final Long id;
        private final String fullName;
        private final String email;
        private final Role role;
        private final List<GrantedAuthority> authorities;
        private String password;

        public AuthenticatedUser(User user) {
            this.id = user.getId();
            this.fullName = user.getFullName();
            this.email = user.getEmail();
            this.role = user.getRole();
            this.password = user.getPassword();
            this.authorities = List.of(
                new SimpleGrantedAuthority("ROLE_" + user.getRole().name())
            );
        }

        public Long getId() {
            return id;
        }

        public String getFullName() {
            return fullName;
        }

        public String getEmail() {
            return email;
        }

        public Role getRole() {
            return role;
        }

        @Override
        public Collection<? extends GrantedAuthority> getAuthorities() {
            return authorities;
        }

        @Override
        public String getPassword() {
            return password;
        }

        @Override
        public String getUsername() {
            return email;
        }

        @Override
        public void eraseCredentials() {
            this.password = null;
        }
    }

    public static class EmailAlreadyExistsException extends RuntimeException {
        public EmailAlreadyExistsException(String message) {
            super(message);
        }
    }
}
