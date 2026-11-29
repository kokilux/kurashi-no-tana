package com.kurashi.service;

import com.kurashi.entity.User;
import com.kurashi.exception.DuplicateEmailException;
import com.kurashi.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public Optional<User> getUserById(Long id) {
        return userRepository.findById(id);
    }

    public Optional<User> getUserByOpenId(String openId) {
        return userRepository.findByOpenId(openId);
    }

    public Optional<User> getUserByEmail(String email) {
        if (email == null) {
            return Optional.empty();
        }
        return userRepository.findByEmailIgnoreCase(email.trim());
    }

    @Transactional
    public User register(String name, String email, String rawPassword) {
        if (name == null || name.isBlank() || name.trim().length() > 100) {
            throw new IllegalArgumentException("表示名は1〜100文字で入力してください");
        }
        if (email == null || email.isBlank() || !email.contains("@") || email.trim().length() > 100) {
            throw new IllegalArgumentException("正しいメールアドレスを入力してください");
        }
        if (rawPassword == null || rawPassword.length() < 8 || rawPassword.length() > 128) {
            throw new IllegalArgumentException("パスワードは8文字以上128文字以内で入力してください");
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateEmailException("Email already exists: " + normalizedEmail);
        }

        User user = User.builder()
                .openId("local-" + UUID.randomUUID())
                .name(name.trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(rawPassword))
                .loginMethod("local")
                .role(User.Role.USER)
                .build();

        return userRepository.save(user);
    }

    @Transactional
    public User upsertUser(User user) {
        Optional<User> existingUser = userRepository.findByOpenId(user.getOpenId());

        if (existingUser.isPresent()) {
            User existing = existingUser.get();
            if (user.getName() != null) {
                existing.setName(user.getName().trim());
            }
            if (user.getEmail() != null) {
                existing.setEmail(user.getEmail().trim().toLowerCase(Locale.ROOT));
            }
            if (user.getLoginMethod() != null) {
                existing.setLoginMethod(user.getLoginMethod());
            }
            existing.setLastSignedIn(LocalDateTime.now());
            return userRepository.save(existing);
        }
        if (user.getEmail() != null) {
            user.setEmail(user.getEmail().trim().toLowerCase(Locale.ROOT));
        }
        return userRepository.save(user);
    }
}
