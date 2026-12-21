package com.exora.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.exora.backend.entity.User;
import com.exora.backend.enums.Role;
import com.exora.backend.repository.UserRepository;
import com.exora.backend.service.AuthService;

/**
 * Optionally seeds an initial ADMIN account from environment variables on startup
 * when EXORA_ADMIN_EMAIL and EXORA_ADMIN_PASSWORD are provided.
 */
@Component
public class AdminBootstrapRunner implements ApplicationRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminFullName;

    public AdminBootstrapRunner(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${exora.admin.email:}") String adminEmail,
            @Value("${exora.admin.password:}") String adminPassword,
            @Value("${exora.admin.full-name:System Administrator}") String adminFullName) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.adminFullName = adminFullName;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String normalizedEmail = AuthService.normalizeEmail(adminEmail);
        if (normalizedEmail.isEmpty() || adminPassword == null || adminPassword.isBlank()) {
            return;
        }
        if (userRepository.existsByEmail(normalizedEmail)) {
            return;
        }

        User admin = new User();
        admin.setFullName(
            adminFullName == null || adminFullName.isBlank()
                ? "System Administrator"
                : adminFullName.trim()
        );
        admin.setEmail(normalizedEmail);
        admin.setPassword(passwordEncoder.encode(adminPassword));
        admin.setRole(Role.ADMIN);
        userRepository.save(admin);
    }
}
