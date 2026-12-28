
package com.exora.backend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.exora.backend.config.SecurityConfig;
import com.exora.backend.entity.Exam;
import com.exora.backend.entity.Question;
import com.exora.backend.entity.User;
import com.exora.backend.enums.Role;
import com.exora.backend.repository.UserRepository;
import com.exora.backend.service.AuthService;
import com.exora.backend.service.AuthService.AuthenticatedUser;
import com.exora.backend.service.ExamService;
import com.exora.backend.service.QuestionService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(controllers = {
    AuthController.class,
    AdminController.class,
    HealthController.class,
    ExamController.class,
    QuestionController.class
})
@Import({ SecurityConfig.class, AuthService.class, AuthExceptionHandler.class })
@TestPropertySource(properties = {
    "EXORA_DEV_USERNAME=exora-dev",
    "EXORA_DEV_PASSWORD=dev-secret-password",
    "app.cors.allowed-origin=http://127.0.0.1:5173"
})
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private ExamService examService;

    @MockitoBean
    private QuestionService questionService;

    private User createSavedUser(
            Long id,
            String fullName,
            String email,
            String rawPassword,
            Role role) {

        User user = new User();
        ReflectionTestUtils.setField(user, "id", id);
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setRole(role);

        return user;
    }

    private Cookie fetchXsrfCookie() throws Exception {

        MvcResult healthResult = mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andReturn();

        Cookie xsrfCookie =
            healthResult.getResponse().getCookie("XSRF-TOKEN");

        assertThat(xsrfCookie).isNotNull();

        return xsrfCookie;
    }

    private MockHttpSession loginAs(
            String email,
            String password,
            Role expectedRole) throws Exception {

        Cookie xsrfCookie = fetchXsrfCookie();

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "email": "%s",
                      "password": "%s"
                    }
                    """.formatted(email, password)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value(expectedRole.name()))
            .andExpect(jsonPath("$.password").doesNotExist())
            .andReturn();

        MockHttpSession session =
            (MockHttpSession) result.getRequest().getSession(false);

        assertThat(session).isNotNull();

        return session;
    }

    @Test
    void studentCanRegisterAndDuplicateEmailOrMismatchedPasswordOrRoleSelfAssignmentAreHandled()
            throws Exception {

        when(userRepository.existsByEmail("newstudent@example.com"))
            .thenReturn(false);

        when(userRepository.existsByEmail("existing@example.com"))
            .thenReturn(true);

        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);

            assertThat(saved.getRole()).isEqualTo(Role.STUDENT);
            assertThat(saved.getPassword()).isNotEqualTo("Password123!");
            assertThat(passwordEncoder.matches(
                "Password123!",
                saved.getPassword()
            )).isTrue();

            ReflectionTestUtils.setField(saved, "id", 99L);

            return saved;
        });

        Cookie xsrfCookie = fetchXsrfCookie();

        // Successful student registration.
        // Supplying role TEACHER must not change the assigned role.
        mockMvc.perform(post("/api/auth/register/student")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "New Student",
                      "email": "NewStudent@Example.com",
                      "password": "Password123!",
                      "confirmPassword": "Password123!",
                      "role": "TEACHER"
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").value(99))
            .andExpect(jsonPath("$.fullName").value("New Student"))
            .andExpect(jsonPath("$.email").value("newstudent@example.com"))
            .andExpect(jsonPath("$.role").value("STUDENT"))
            .andExpect(jsonPath("$.password").doesNotExist());

        // Duplicate email rejected.
        mockMvc.perform(post("/api/auth/register/student")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Duplicate Student",
                      "email": "existing@example.com",
                      "password": "Password123!",
                      "confirmPassword": "Password123!"
                    }
                    """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message")
                .value("An account with this email already exists."));

        // Mismatched password confirmation rejected.
        mockMvc.perform(post("/api/auth/register/student")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "New Student",
                      "email": "other@example.com",
                      "password": "Password123!",
                      "confirmPassword": "DifferentPassword123!"
                    }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message")
                .value("Passwords do not match."));
    }

    @Test
    void studentLoginCurrentUserAndLogoutLifecycleWorksAndBlocksProtectedRoutesWhenSignedOut()
            throws Exception {

        User student = createSavedUser(
            42L,
            "Asha Verma",
            "asha@example.com",
            "Secret123!",
            Role.STUDENT
        );

        when(userRepository.findByEmail("asha@example.com"))
            .thenReturn(Optional.of(student));

        Cookie xsrfCookie = fetchXsrfCookie();

        // Student logs in and session is created.
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "email": "Asha@Example.com",
                      "password": "Secret123!"
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(4))
            .andExpect(jsonPath("$.id").value(42))
            .andExpect(jsonPath("$.fullName").value("Asha Verma"))
            .andExpect(jsonPath("$.email").value("asha@example.com"))
            .andExpect(jsonPath("$.role").value("STUDENT"))
            .andExpect(jsonPath("$.password").doesNotExist())
            .andReturn();

        MockHttpSession session =
            (MockHttpSession) loginResult.getRequest().getSession(false);

        assertThat(session).isNotNull();

        Object storedContext = session.getAttribute(
            HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY
        );

        assertThat(storedContext).isInstanceOf(SecurityContext.class);

        SecurityContext securityContext = (SecurityContext) storedContext;

        AuthenticatedUser principal =
            (AuthenticatedUser) securityContext
                .getAuthentication()
                .getPrincipal();

        assertThat(principal.getPassword()).isNull();
        assertThat(securityContext.getAuthentication().getCredentials()).isNull();

        // Current authenticated user endpoint.
        mockMvc.perform(get("/api/auth/me").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(42))
            .andExpect(jsonPath("$.fullName").value("Asha Verma"))
            .andExpect(jsonPath("$.email").value("asha@example.com"))
            .andExpect(jsonPath("$.role").value("STUDENT"))
            .andExpect(jsonPath("$.password").doesNotExist());

        // Student cannot access teacher or admin endpoints.
        mockMvc.perform(get("/api/exams").session(session))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/teachers")
                .session(session)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Unauthorized Teacher",
                      "email": "teacher@example.com",
                      "password": "Password123!"
                    }
                    """))
            .andExpect(status().isForbidden());

        // Student logs out and session is invalidated.
        mockMvc.perform(post("/api/auth/logout")
                .session(session)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue()))
            .andExpect(status().isOk())
            .andExpect(cookie().maxAge("JSESSIONID", 0))
            .andExpect(cookie().maxAge("XSRF-TOKEN", 0))
            .andExpect(jsonPath("$.message")
                .value("Signed out successfully."));

        assertThat(session.isInvalid()).isTrue();

        // Invalidated session cannot access protected routes.
        mockMvc.perform(get("/api/auth/me").session(session))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void incorrectPasswordUnknownEmailAndUnauthenticatedAccessAreRejected()
            throws Exception {

        User student = createSavedUser(
            10L,
            "Asha Verma",
            "asha@example.com",
            "Secret123!",
            Role.STUDENT
        );

        when(userRepository.findByEmail("asha@example.com"))
            .thenReturn(Optional.of(student));

        when(userRepository.findByEmail("unknown@example.com"))
            .thenReturn(Optional.empty());

        Cookie xsrfCookie = fetchXsrfCookie();

        // Incorrect password rejected.
        MvcResult wrongPassword = mockMvc.perform(post("/api/auth/login")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "email": "asha@example.com",
                      "password": "WrongPassword!"
                    }
                    """))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.message")
                .value("Invalid email or password."))
            .andReturn();

        assertThat(wrongPassword.getRequest().getSession(false)).isNull();

        // Unknown email rejected.
        MvcResult unknownUser = mockMvc.perform(post("/api/auth/login")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "email": "unknown@example.com",
                      "password": "Secret123!"
                    }
                    """))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.message")
                .value("Invalid email or password."))
            .andReturn();

        assertThat(unknownUser.getRequest().getSession(false)).isNull();

        // Unauthenticated users cannot access protected endpoints.
        mockMvc.perform(get("/api/auth/me"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/exams"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/admin/teachers"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/admin/teachers")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Teacher One",
                      "email": "t1@example.com",
                      "password": "Password123!"
                    }
                    """))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void adminCanLogInAndCreateTeacherAccountsWhilePublicTeacherRegistrationIsBlocked()
            throws Exception {

        User admin = createSavedUser(
            1L,
            "Platform Admin",
            "admin@example.com",
            "AdminPass123!",
            Role.ADMIN
        );

        User savedTeacher = createSavedUser(
            55L,
            "Prof. Meera Rao",
            "newteacher@example.com",
            "InitialPass123!",
            Role.TEACHER
        );

        when(userRepository.findByEmail("admin@example.com"))
            .thenReturn(Optional.of(admin));

        when(userRepository.existsByEmail("newteacher@example.com"))
            .thenReturn(false);

        when(userRepository.existsByEmail("existingteacher@example.com"))
            .thenReturn(true);

        when(userRepository.findAllByRoleOrderByCreatedAtDesc(Role.TEACHER))
            .thenReturn(List.of(savedTeacher));

        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);

            assertThat(saved.getRole()).isEqualTo(Role.TEACHER);
            assertThat(passwordEncoder.matches(
                "InitialPass123!",
                saved.getPassword()
            )).isTrue();

            ReflectionTestUtils.setField(saved, "id", 55L);

            return saved;
        });

        Cookie xsrfCookie = fetchXsrfCookie();

        // Public teacher registration must not be accessible.
        mockMvc.perform(post("/api/auth/register/teacher")
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Public Teacher",
                      "email": "publicteacher@example.com",
                      "password": "Password123!"
                    }
                    """))
            .andExpect(status().isUnauthorized());

        // Admin logs in and creates a teacher account.
        MockHttpSession adminSession =
            loginAs("admin@example.com", "AdminPass123!", Role.ADMIN);

        mockMvc.perform(get("/api/auth/me").session(adminSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("admin@example.com"))
            .andExpect(jsonPath("$.role").value("ADMIN"));

        mockMvc.perform(post("/api/admin/teachers")
                .session(adminSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Prof. Meera Rao",
                      "email": "NewTeacher@Example.com",
                      "password": "InitialPass123!",
                      "role": "ADMIN"
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").value(55))
            .andExpect(jsonPath("$.fullName").value("Prof. Meera Rao"))
            .andExpect(jsonPath("$.email").value("newteacher@example.com"))
            .andExpect(jsonPath("$.role").value("TEACHER"))
            .andExpect(jsonPath("$.password").doesNotExist());

        mockMvc.perform(post("/api/admin/teachers")
                .session(adminSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Duplicate Teacher",
                      "email": "existingteacher@example.com",
                      "password": "InitialPass123!"
                    }
                    """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message")
                .value("An account with this email already exists."));

        mockMvc.perform(get("/api/admin/teachers").session(adminSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value(55))
            .andExpect(jsonPath("$[0].email").value("newteacher@example.com"))
            .andExpect(jsonPath("$[0].role").value("TEACHER"))
            .andExpect(jsonPath("$[0].password").doesNotExist());
    }

    @Test
    void dataIntegrityViolationsDistinguishCheckConstraintsFromUniqueEmailConflicts()
            throws Exception {

        User admin = createSavedUser(
            1L,
            "Platform Admin",
            "admin@example.com",
            "AdminPass123!",
            Role.ADMIN
        );

        when(userRepository.findByEmail("admin@example.com"))
            .thenReturn(Optional.of(admin));

        when(userRepository.existsByEmail("checkfail@example.com"))
            .thenReturn(false);

        when(userRepository.existsByEmail("race@example.com"))
            .thenReturn(false);

        when(userRepository.save(any(User.class)))
            .thenThrow(new DataIntegrityViolationException(
                "check constraint failed",
                new ConstraintViolationException(
                    "users_role_check failed",
                    new SQLException(
                        "violates check constraint \"users_role_check\"",
                        "23514"
                    ),
                    "users_role_check"
                )
            ))
            .thenThrow(new DataIntegrityViolationException(
                "unique email failed",
                new ConstraintViolationException(
                    "unique email failed",
                    new SQLException(
                        "duplicate key value violates unique constraint",
                        "23505"
                    ),
                    "uk6dotkott2kjsp8vw4d0m25fb7"
                )
            ));

        Cookie xsrfCookie = fetchXsrfCookie();

        MockHttpSession adminSession =
            loginAs("admin@example.com", "AdminPass123!", Role.ADMIN);

        mockMvc.perform(post("/api/admin/teachers")
                .session(adminSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Check Fail",
                      "email": "checkfail@example.com",
                      "password": "InitialPass123!"
                    }
                    """))
            .andExpect(status().isInternalServerError())
            .andExpect(jsonPath("$.message")
                .value("Unable to save account due to a database constraint error."));

        mockMvc.perform(post("/api/admin/teachers")
                .session(adminSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Race Condition",
                      "email": "race@example.com",
                      "password": "InitialPass123!"
                    }
                    """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message")
                .value("An account with this email already exists."));
    }

    @Test
    void teacherCanLogInAccessExamsManageQuestionsAndCannotAccessAdminEndpoints()
            throws Exception {

        User teacher = createSavedUser(
            20L,
            "Prof. Kiran Nair",
            "kiran@example.com",
            "TeacherPass123!",
            Role.TEACHER
        );

        when(userRepository.findByEmail("kiran@example.com"))
            .thenReturn(Optional.of(teacher));

        UUID examId = UUID.randomUUID();

        Exam createdExam = new Exam(
            "Midterm Physics",
            "Mechanics & Optics",
            60
        );

        ReflectionTestUtils.setField(createdExam, "id", examId);
        ReflectionTestUtils.setField(createdExam, "createdAt", Instant.now());
        ReflectionTestUtils.setField(createdExam, "updatedAt", Instant.now());

        Exam publishedExam = new Exam(
            "Midterm Physics",
            "Mechanics & Optics",
            60
        );

        ReflectionTestUtils.setField(publishedExam, "id", examId);
        publishedExam.publish();
        ReflectionTestUtils.setField(publishedExam, "createdAt", Instant.now());
        ReflectionTestUtils.setField(publishedExam, "updatedAt", Instant.now());

        Question savedQuestion = new Question(
            createdExam,
            Question.QuestionType.MCQ,
            "What is the SI unit of force?",
            "Joule",
            "Newton",
            "Watt",
            "Pascal",
            Question.Choice.B,
            null,
            null,
            5,
            1
        );

        ReflectionTestUtils.setField(
            savedQuestion,
            "id",
            UUID.randomUUID()
        );

        when(examService.getExamsForUser(20L, Role.TEACHER))
            .thenReturn(List.of(createdExam));

        // Controller passes the authenticated teacher's database ID.
        // The default attempt limit is 1.
        when(examService.createExam(
            "Midterm Physics",
            "Mechanics & Optics",
            60,
            1,
            20L
        )).thenReturn(createdExam);

        when(examService.publishExam(
            examId,
            20L,
            Role.TEACHER
        )).thenReturn(publishedExam);

        when(questionService.createQuestion(
            eq(examId),
            eq(Question.QuestionType.MCQ),
            anyString(),
            anyString(),
            anyString(),
            anyString(),
            anyString(),
            eq(Question.Choice.B),
            any(),
            any(),
            anyInt(),
            anyInt(),
            eq(20L),
            eq(Role.TEACHER)
        )).thenReturn(savedQuestion);

        when(questionService.getQuestionsByExamId(
            examId,
            20L,
            Role.TEACHER
        )).thenReturn(List.of(savedQuestion));

        Cookie xsrfCookie = fetchXsrfCookie();

        // Teacher logs in and accesses Teacher Studio endpoints.
        MockHttpSession teacherSession =
            loginAs("kiran@example.com", "TeacherPass123!", Role.TEACHER);

        mockMvc.perform(get("/api/auth/me").session(teacherSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("kiran@example.com"))
            .andExpect(jsonPath("$.role").value("TEACHER"));

        // Teachers must NOT access admin endpoints.
        mockMvc.perform(get("/api/admin/teachers").session(teacherSession))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/teachers")
                .session(teacherSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Another Teacher",
                      "email": "t2@example.com",
                      "password": "Password123!"
                    }
                    """))
            .andExpect(status().isForbidden());

        // Existing exam creation, publishing, and question management.
        mockMvc.perform(get("/api/exams").session(teacherSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].title").value("Midterm Physics"));

        mockMvc.perform(post("/api/exams")
                .session(teacherSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Midterm Physics",
                      "description": "Mechanics & Optics",
                      "durationMinutes": 60
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").value(examId.toString()))
            .andExpect(jsonPath("$.status").value("DRAFT"));

        mockMvc.perform(post("/api/exams/{examId}/questions", examId)
                .session(teacherSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "questionType": "MCQ",
                      "questionText": "What is the SI unit of force?",
                      "choiceA": "Joule",
                      "choiceB": "Newton",
                      "choiceC": "Watt",
                      "choiceD": "Pascal",
                      "correctChoice": "B",
                      "points": 5,
                      "questionOrder": 1
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.questionText")
                .value("What is the SI unit of force?"))
            .andExpect(jsonPath("$.correctChoice").value("B"));

        mockMvc.perform(get(
                "/api/exams/{examId}/questions",
                examId
            ).session(teacherSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].questionOrder").value(1));

        mockMvc.perform(patch("/api/exams/{examId}/publish", examId)
                .session(teacherSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PUBLISHED"));
    }

    @Test
    void loginRotatesSessionIdCsrfProtectionIsEnforcedAndCorsPreflightIsPreserved()
            throws Exception {

        User student = createSavedUser(
            7L,
            "Rohan Mehta",
            "rohan@example.com",
            "Pass1234!",
            Role.STUDENT
        );

        when(userRepository.findByEmail("rohan@example.com"))
            .thenReturn(Optional.of(student));

        when(examService.getAllExams())
            .thenReturn(List.of());

        Cookie xsrfCookie = fetchXsrfCookie();

        MockHttpSession existingSession = new MockHttpSession();
        String originalSessionId = existingSession.getId();

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                .session(existingSession)
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "email": "rohan@example.com",
                      "password": "Pass1234!"
                    }
                    """))
            .andExpect(status().isOk())
            .andReturn();

        MockHttpSession rotatedSession =
            (MockHttpSession) result.getRequest().getSession(false);

        assertThat(rotatedSession).isNotNull();
        assertThat(rotatedSession.getId()).isNotEqualTo(originalSessionId);

        // CSRF protection: login without token is rejected.
        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "email": "rohan@example.com",
                      "password": "Pass1234!"
                    }
                    """))
            .andExpect(status().isForbidden());

        // CSRF protection: logout without token is rejected.
        mockMvc.perform(post("/api/auth/logout"))
            .andExpect(status().isForbidden());

        // CORS preflight remains available.
        mockMvc.perform(options("/api/auth/login")
                .header("Origin", "http://127.0.0.1:5173")
                .header("Access-Control-Request-Method", "POST"))
            .andExpect(status().isOk())
            .andExpect(header().string(
                "Access-Control-Allow-Origin",
                "http://127.0.0.1:5173"
            ))
            .andExpect(header().string(
                "Access-Control-Allow-Credentials",
                "true"
            ));

        // Development teacher can use HTTP Basic authentication.
        mockMvc.perform(get("/api/exams")
                .with(httpBasic("exora-dev", "dev-secret-password")))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/me")
                .with(httpBasic("exora-dev", "dev-secret-password")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("TEACHER"));

        // Development teacher cannot access admin endpoints.
        mockMvc.perform(get("/api/admin/teachers")
                .with(httpBasic("exora-dev", "dev-secret-password")))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/teachers")
                .with(httpBasic("exora-dev", "dev-secret-password"))
                .cookie(xsrfCookie)
                .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Blocked By Dev",
                      "email": "blockeddev@example.com",
                      "password": "InitialPass123!"
                    }
                    """))
            .andExpect(status().isForbidden());
    }
}
