package com.kurashi.config;

import com.kurashi.repository.UserRepository;
import com.kurashi.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("dev")
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final UserService userService;

    @Override
    public void run(String... args) {
        if (!userRepository.existsByEmailIgnoreCase("demo@example.com")) {
            userService.register("デモユーザー", "demo@example.com", "password123");
        }
    }
}
