package com.railnova.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Enter your full name.") @Size(max = 120, message = "Name must be 120 characters or fewer.") String fullName,
        @NotBlank(message = "Enter your email address.") @Email(message = "Enter a valid email address.") @Size(max = 254) String email,
        @NotBlank(message = "Create a password.")
        @Size(min = 10, max = 72, message = "Password must be 10 to 72 characters.")
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Password must include a letter and a number.") String password) {}
