package com.railnova.user;

import java.util.List;
import java.util.UUID;

public record UserResponse(UUID id, String email, String fullName, String phone, boolean emailVerified, List<String> roles) {
    public static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getEmail(), u.getFullName(), u.getPhone(), u.isEmailVerified(),
                u.getRoles().stream().map(Role::getName).sorted().toList());
    }
}
