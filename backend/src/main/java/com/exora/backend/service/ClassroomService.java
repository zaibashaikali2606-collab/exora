package com.exora.backend.service;

import java.security.SecureRandom;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.exora.backend.entity.Classroom;
import com.exora.backend.entity.ClassroomEnrollment;
import com.exora.backend.entity.Exam;
import com.exora.backend.entity.ExamAssignment;
import com.exora.backend.entity.User;
import com.exora.backend.enums.Role;
import com.exora.backend.repository.ClassroomEnrollmentRepository;
import com.exora.backend.repository.ClassroomRepository;
import com.exora.backend.repository.ExamAssignmentRepository;
import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.UserRepository;

@Service
@Transactional(readOnly = true)
public class ClassroomService {

    private static final String JOIN_CODE_CHARACTERS =
            "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final ClassroomRepository classroomRepository;
    private final ClassroomEnrollmentRepository enrollmentRepository;
    private final ExamAssignmentRepository assignmentRepository;
    private final ExamRepository examRepository;
    private final UserRepository userRepository;
    private final SecureRandom secureRandom = new SecureRandom();

    public ClassroomService(
            ClassroomRepository classroomRepository,
            ClassroomEnrollmentRepository enrollmentRepository,
            ExamAssignmentRepository assignmentRepository,
            ExamRepository examRepository,
            UserRepository userRepository) {
        this.classroomRepository = classroomRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.assignmentRepository = assignmentRepository;
        this.examRepository = examRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public Classroom createClassroom(Long teacherId, String name) {
        User teacher = userRepository.findById(teacherId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Teacher account not found."
                ));

        if (teacher.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only teachers can create classrooms."
            );
        }

        String normalizedName = name == null ? "" : name.trim();
        if (normalizedName.isEmpty() || normalizedName.length() > 120) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Classroom name is required and must be 120 characters or fewer."
            );
        }

        Classroom classroom = new Classroom(
                teacher,
                normalizedName,
                generateJoinCode()
        );

        return classroomRepository.save(classroom);
    }

    public List<Classroom> getTeacherClassrooms(Long teacherId) {
        return classroomRepository.findByTeacher_IdOrderByCreatedAtDesc(
                teacherId
        );
    }

    @Transactional
    public ClassroomEnrollment joinClassroom(Long studentId, String joinCode) {
        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Student account not found."
                ));

        if (student.getRole() != Role.STUDENT) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only students can join classrooms."
            );
        }

        String normalizedCode = joinCode == null
                ? ""
                : joinCode.trim().toUpperCase(Locale.ROOT);

        if (normalizedCode.length() != 8) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Enter a valid 8-character classroom join code."
            );
        }

        Classroom classroom = classroomRepository.findByJoinCode(normalizedCode)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No classroom was found for that join code."
                ));

        return enrollmentRepository
                .findByClassroom_IdAndStudent_Id(classroom.getId(), studentId)
                .orElseGet(() -> enrollmentRepository.save(
                        new ClassroomEnrollment(classroom, student)
                ));
    }

    public List<Classroom> getStudentClassrooms(Long studentId) {
        return enrollmentRepository
                .findByStudent_IdOrderByJoinedAtDesc(studentId)
                .stream()
                .map(ClassroomEnrollment::getClassroom)
                .toList();
    }

    @Transactional
    public ExamAssignment assignExam(
            Long teacherId,
            UUID classroomId,
            UUID examId) {

        Classroom classroom = classroomRepository
                .findByIdAndTeacher_Id(classroomId, teacherId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Classroom not found."
                ));

        Exam exam = examRepository.findById(examId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Exam not found."
                ));

        if (exam.getTeacher() == null
                || !exam.getTeacher().getId().equals(teacherId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can assign only your own exams."
            );
        }

        if (exam.getStatus() != Exam.Status.PUBLISHED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Publish the exam before assigning it to a classroom."
            );
        }

        if (assignmentRepository.existsByClassroom_IdAndExam_Id(
                classroomId,
                examId
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This exam is already assigned to the classroom."
            );
        }

        return assignmentRepository.save(
                new ExamAssignment(classroom, exam)
        );
    }

    public List<ExamAssignment> getClassroomAssignments(
            Long teacherId,
            UUID classroomId) {

        classroomRepository.findByIdAndTeacher_Id(classroomId, teacherId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Classroom not found."
                ));

        return assignmentRepository
                .findByClassroom_IdOrderByAssignedAtDesc(classroomId);
    }

    public List<Exam> getPublishedExamsForStudent(Long studentId) {

    List<UUID> classroomIds = enrollmentRepository
            .findByStudent_IdOrderByJoinedAtDesc(studentId)
            .stream()
            .map(enrollment -> enrollment.getClassroom().getId())
            .distinct()
            .toList();

    if (classroomIds.isEmpty()) {
        return List.of();
    }

    Map<UUID, Exam> uniqueExams = new LinkedHashMap<>();

    assignmentRepository
            .findByClassroom_IdInAndExam_StatusOrderByAssignedAtDesc(
                    classroomIds,
                    Exam.Status.PUBLISHED
            )
            .forEach(assignment ->
                    uniqueExams.putIfAbsent(
                            assignment.getExam().getId(),
                            assignment.getExam()
                    )
            );

    return List.copyOf(uniqueExams.values());
}


public List<Exam> getPublishedExamsForStudentInClassroom(
        Long studentId,
        UUID classroomId) {

    boolean isEnrolled = enrollmentRepository
            .existsByClassroom_IdAndStudent_Id(classroomId, studentId);

    if (!isEnrolled) {
        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "You are not enrolled in this classroom."
        );
    }

    return assignmentRepository
            .findByClassroom_IdOrderByAssignedAtDesc(classroomId)
            .stream()
            .map(ExamAssignment::getExam)
            .filter(exam -> exam.getStatus() == Exam.Status.PUBLISHED)
            .distinct()
            .toList();
}

    public void requireStudentAssignment(Long studentId, UUID examId) {
        List<UUID> classroomIds = enrollmentRepository
                .findByStudent_IdOrderByJoinedAtDesc(studentId)
                .stream()
                .map(enrollment -> enrollment.getClassroom().getId())
                .distinct()
                .toList();

        if (classroomIds.isEmpty()
                || !assignmentRepository
                        .existsByClassroom_IdInAndExam_Id(classroomIds, examId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This exam is not assigned to one of your classrooms."
            );
        }
    }

    private String generateJoinCode() {
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder code = new StringBuilder(8);

            for (int character = 0; character < 8; character++) {
                int index = secureRandom.nextInt(JOIN_CODE_CHARACTERS.length());
                code.append(JOIN_CODE_CHARACTERS.charAt(index));
            }

            String candidate = code.toString();
            if (!classroomRepository.existsByJoinCode(candidate)) {
                return candidate;
            }
        }

        throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not generate a classroom join code. Please try again."
        );
    }
}