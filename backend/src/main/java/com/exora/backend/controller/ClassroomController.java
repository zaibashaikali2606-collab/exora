package com.exora.backend.controller;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Classroom;
import com.exora.backend.entity.ClassroomEnrollment;
import com.exora.backend.entity.ExamAssignment;
import com.exora.backend.service.AuthService;
import com.exora.backend.service.ClassroomService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api")
public class ClassroomController {

    private final ClassroomService classroomService;

    public ClassroomController(ClassroomService classroomService) {
        this.classroomService = classroomService;
    }

    private AuthService.AuthenticatedUser getCurrentUser(
            Authentication authentication) {
        if (authentication == null
                || !(authentication.getPrincipal()
                instanceof AuthService.AuthenticatedUser user)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in."
            );
        }
        return user;
    }

    @GetMapping("/teacher/classrooms")
    public List<ClassroomResponse> getTeacherClassrooms(
            Authentication authentication) {
        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        return classroomService.getTeacherClassrooms(user.getId())
                .stream()
                .map(ClassroomResponse::from)
                .toList();
    }

    @PostMapping("/teacher/classrooms")
    public ResponseEntity<ClassroomResponse> createClassroom(
            @Valid @RequestBody CreateClassroomRequest request,
            Authentication authentication) {
        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        Classroom classroom = classroomService.createClassroom(
                user.getId(),
                request.name()
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ClassroomResponse.from(classroom));
    }

    @GetMapping("/teacher/classrooms/{classroomId}/exams")
    public List<ExamAssignmentResponse> getClassroomAssignments(
            @PathVariable UUID classroomId,
            Authentication authentication) {
        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        return classroomService
                .getClassroomAssignments(user.getId(), classroomId)
                .stream()
                .map(ExamAssignmentResponse::from)
                .toList();
    }

    @PostMapping("/teacher/classrooms/{classroomId}/exams/{examId}")
    public ResponseEntity<ExamAssignmentResponse> assignExam(
            @PathVariable UUID classroomId,
            @PathVariable UUID examId,
            Authentication authentication) {
        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        ExamAssignment assignment = classroomService.assignExam(
                user.getId(),
                classroomId,
                examId
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ExamAssignmentResponse.from(assignment));
    }

    @GetMapping("/student/classrooms")
    public List<StudentClassroomResponse> getStudentClassrooms(
            Authentication authentication) {
        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        return classroomService.getStudentClassrooms(user.getId())
                .stream()
                .map(StudentClassroomResponse::from)
                .toList();
    }

    @PostMapping("/student/classrooms/join")
    public ResponseEntity<StudentClassroomResponse> joinClassroom(
            @Valid @RequestBody JoinClassroomRequest request,
            Authentication authentication) {
        AuthService.AuthenticatedUser user = getCurrentUser(authentication);

        ClassroomEnrollment enrollment = classroomService.joinClassroom(
                user.getId(),
                request.joinCode()
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(StudentClassroomResponse.from(enrollment.getClassroom()));
    }

    public record CreateClassroomRequest(
            @NotBlank
            @Size(max = 120)
            String name
    ) {
    }

    public record JoinClassroomRequest(
            @NotBlank
            @Size(min = 8, max = 8)
            String joinCode
    ) {
    }

    public record ClassroomResponse(
            UUID id,
            String name,
            String joinCode,
            Instant createdAt
    ) {
        public static ClassroomResponse from(Classroom classroom) {
            return new ClassroomResponse(
                    classroom.getId(),
                    classroom.getName(),
                    classroom.getJoinCode(),
                    classroom.getCreatedAt()
            );
        }
    }

    public record StudentClassroomResponse(
            UUID id,
            String name
    ) {
        public static StudentClassroomResponse from(Classroom classroom) {
            return new StudentClassroomResponse(
                    classroom.getId(),
                    classroom.getName()
            );
        }
    }

    public record ExamAssignmentResponse(
            UUID id,
            UUID classroomId,
            UUID examId,
            String examTitle,
            Instant assignedAt
    ) {
        public static ExamAssignmentResponse from(ExamAssignment assignment) {
            return new ExamAssignmentResponse(
                    assignment.getId(),
                    assignment.getClassroom().getId(),
                    assignment.getExam().getId(),
                    assignment.getExam().getTitle(),
                    assignment.getAssignedAt()
            );
        }
    }
}