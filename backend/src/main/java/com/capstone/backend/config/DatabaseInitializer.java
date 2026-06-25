package com.capstone.backend.config;

import com.capstone.backend.model.User;
import com.capstone.backend.repository.UserRepository;
import com.capstone.backend.util.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DatabaseInitializer implements CommandLineRunner {

    private final UserRepository userRepository;

    @Override
    public void run(String... args) throws Exception {
        seedUser("admin", "admin123", "ADMIN");
        seedUser("manager", "manager123", "MANAGER");
        seedUser("user", "user123", "USER");
    }

    private void seedUser(String username, String password, String role) {
        if (!userRepository.existsByUsername(username)) {
            User user = User.builder()
                    .username(username)
                    .password(JwtUtil.hashPassword(password))
                    .role(role)
                    .build();
            userRepository.save(user);
            System.out.println("Seeded default user: " + username + " with role: " + role);
        }
    }
}
