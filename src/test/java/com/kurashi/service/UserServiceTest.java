package com.kurashi.service;

import com.kurashi.entity.User;
import com.kurashi.exception.DuplicateEmailException;
import com.kurashi.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UserService userService;

    @Test
    void register_normalizesEmailEncodesPasswordAndAssignsUserRole() {
        when(userRepository.existsByEmailIgnoreCase("taro@example.com")).thenReturn(false);
        when(passwordEncoder.encode("secret123")).thenReturn("hashed-secret");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User created = userService.register("  太郎  ", "  Taro@Example.COM ", "secret123");

        assertThat(created.getName()).isEqualTo("太郎");
        assertThat(created.getEmail()).isEqualTo("taro@example.com");
        assertThat(created.getPassword()).isEqualTo("hashed-secret");
        assertThat(created.getRole()).isEqualTo(User.Role.USER);
        assertThat(created.getOpenId()).startsWith("local-");
    }

    @Test
    void register_throwsDuplicateEmailExceptionWhenEmailAlreadyRegistered() {
        when(userRepository.existsByEmailIgnoreCase("dup@example.com")).thenReturn(true);

        assertThatThrownBy(() -> userService.register("花子", "DUP@example.com", "password123"))
                .isInstanceOf(DuplicateEmailException.class);
    }

    @Test
    void register_rejectsBlankNameInvalidEmailOrShortPassword() {
        assertThatThrownBy(() -> userService.register("   ", "a@example.com", "password123"))
                .isInstanceOf(IllegalArgumentException.class);

        assertThatThrownBy(() -> userService.register("花子", "not-an-email", "password123"))
                .isInstanceOf(IllegalArgumentException.class);

        assertThatThrownBy(() -> userService.register("花子", "a@example.com", "short"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void upsertUser_updatesExistingUserFieldsAndTimestamp() {
        User existing = User.builder()
                .id(1L)
                .openId("oauth-123")
                .name("旧名")
                .email("old@example.com")
                .password("pw")
                .build();

        when(userRepository.findByOpenId("oauth-123")).thenReturn(Optional.of(existing));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User incoming = User.builder()
                .openId("oauth-123")
                .name("新名")
                .email("New@Example.com")
                .loginMethod("oauth")
                .build();

        User saved = userService.upsertUser(incoming);

        assertThat(saved.getName()).isEqualTo("新名");
        assertThat(saved.getEmail()).isEqualTo("new@example.com");
        assertThat(saved.getLoginMethod()).isEqualTo("oauth");
        assertThat(saved.getLastSignedIn()).isNotNull();
    }
}
