package com.railnova.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Enter your email address.") @Size(max = 254) String email,
        @NotBlank(message = "Enter your password.") @Size(max = 72) String password) {}
