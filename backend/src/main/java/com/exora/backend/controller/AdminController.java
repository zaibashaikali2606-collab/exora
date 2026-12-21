package com.exora.backend.controller;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.exora.backend.entity.User;
import com.exora.backend.enums.Role;
import com.exora.backend.service.AuthService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AuthService authService;

    public AdminController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/teachers")
    public ResponseEntity<TeacherResponse> createTeacher(
            @Valid @RequestBody CreateTeacherRequest request) {
        User createdTeacher = authService.createTeacher(
            request.fullName(),
            request.email(),
            request.password()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(TeacherResponse.from(createdTeacher));
    }

    @GetMapping("/teachers")
    public ResponseEntity<List<TeacherResponse>> listTeachers() {
        List<TeacherResponse> teachers = authService.getTeachers()
            .stream()
            .map(TeacherResponse::from)
            .toList();
        return ResponseEntity.ok(teachers);
    }

    public record CreateTeacherRequest(
        @NotBlank(message = "Full name is required.")
        @Size(max = 255, message = "Full name must be 255 characters or fewer.")
        String fullName,

        @NotBlank(message = "Email is required.")
        @Email(message = "Email must be a valid email address.")
        @Size(max = 255, message = "Email must be 255 characters or fewer.")
        String email,

        @NotBlank(message = "Initial password is required.")
        @Size(min = 8, max = 72, message = "Initial password must be between 8 and 72 characters.")
        String password
    ) {
    }

    public record TeacherResponse(
        Long id,
        String fullName,
        String email,
        Role role,
        LocalDateTime createdAt
    ) {
        public static TeacherResponse from(User user) {
            return new TeacherResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getCreatedAt()
            );
        }
    }
}
