package com.capstone.backend.controller;

import com.capstone.backend.dto.AuthRequest;
import com.capstone.backend.dto.AuthResponse;
import com.capstone.backend.model.User;
import com.capstone.backend.repository.UserRepository;
import com.capstone.backend.util.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

@RestController
@RequestMapping("/auth")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;

    @PostMapping("/signup")
    public ResponseEntity<?> signup(@RequestBody AuthRequest request) {
        if (userRepository.existsByUsername(request.getUsername())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body("Username already exists");
        }
        
        User user = User.builder()
                .username(request.getUsername())
                .password(JwtUtil.hashPassword(request.getPassword()))
                .build();
        userRepository.save(user);

        String token = JwtUtil.generateToken(user.getUsername(), user.getRole());
        return ResponseEntity.ok(AuthResponse.builder().token(token).username(user.getUsername()).role(user.getRole()).build());
    }

    @PostMapping("/signin")
    public ResponseEntity<?> signin(@RequestBody AuthRequest request) {
        java.util.Optional<User> userOpt = userRepository.findByUsername(request.getUsername());
        if (userOpt.isPresent() && userOpt.get().getPassword().equals(JwtUtil.hashPassword(request.getPassword()))) {
            User user = userOpt.get();
            String token = JwtUtil.generateToken(user.getUsername(), user.getRole());
            return ResponseEntity.ok(AuthResponse.builder().token(token).username(user.getUsername()).role(user.getRole()).build());
        } else {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid username or password");
        }
    }
}
