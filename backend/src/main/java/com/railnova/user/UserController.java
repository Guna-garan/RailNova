package com.railnova.user;

import com.railnova.exception.ApiException;
import com.railnova.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users/me")
public class UserController {
    private final UserRepository users;

    public UserController(UserRepository users) { this.users = users; }

    /** Identity always comes from the verified token, never from a request parameter. */
    private User current() {
        return users.findById(CurrentUser.id())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Please sign in again."));
    }

    @GetMapping
    public UserResponse me() { return UserResponse.from(current()); }

    @PutMapping
    @Transactional
    public UserResponse update(@Valid @RequestBody UpdateProfileRequest req) {
        User u = current();
        u.setFullName(req.fullName().trim());
        u.setPhone(req.phone() == null || req.phone().isBlank() ? null : req.phone().trim());
        return UserResponse.from(u);
    }
}
