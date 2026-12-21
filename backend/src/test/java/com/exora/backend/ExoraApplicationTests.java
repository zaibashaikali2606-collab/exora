
package com.exora.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.exora.backend.repository.ExamRepository;
import com.exora.backend.repository.QuestionRepository;
import com.exora.backend.repository.UserRepository;

@SpringBootTest
@TestPropertySource(properties = {
    "spring.autoconfigure.exclude=org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration,org.springframework.boot.hibernate.autoconfigure.HibernateJpaAutoConfiguration"
})
class ExoraApplicationTests {

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private ExamRepository examRepository;

    @MockitoBean
    private QuestionRepository questionRepository;

    @Test
    void contextLoads() {
    }

}
