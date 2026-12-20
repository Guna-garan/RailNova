package com.railnova.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Enter your full name.") @Size(max = 120, message = "Name must be 120 characters or fewer.") String fullName,
        @Pattern(regexp = "^$|^[0-9+ ()-]{7,20}$", message = "Enter a valid phone number.") String phone) {}
