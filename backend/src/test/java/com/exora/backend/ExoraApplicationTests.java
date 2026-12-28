
package com.exora.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.ClassroomRepository;
import com.exora.backend.repository.ClassroomEnrollmentRepository;
import com.exora.backend.repository.ExamAssignmentRepository;
import com.exora.backend.repository.QuestionRepository;
import com.exora.backend.repository.UserRepository;
import com.exora.backend.repository.ExamAttemptRepository;
import com.exora.backend.repository.StudentAnswerRepository;
import com.exora.backend.repository.ExamAttemptEventRepository;


@SpringBootTest
@TestPropertySource(properties = {
    "spring.autoconfigure.exclude=org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration,org.springframework.boot.hibernate.autoconfigure.HibernateJpaAutoConfiguration"
})
class ExoraApplicationTests {
    @MockitoBean
    private StudentAnswerRepository studentAnswerRepository;
    @MockitoBean
    private ExamAttemptRepository examAttemptRepository;@MockitoBean
    private ExamAttemptEventRepository examAttemptEventRepository;


    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private ExamRepository examRepository;

    @MockitoBean
    private QuestionRepository questionRepository;

    @MockitoBean
    private ClassroomRepository classroomRepository;

    @MockitoBean
    private ClassroomEnrollmentRepository classroomEnrollmentRepository;

    @MockitoBean
    private ExamAssignmentRepository examAssignmentRepository;

    @Test
    void contextLoads() {
    }

}
