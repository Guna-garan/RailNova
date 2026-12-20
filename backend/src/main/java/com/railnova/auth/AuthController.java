package com.railnova.auth;

import com.railnova.security.CurrentUser;
import com.railnova.user.UserResponse;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private static final String COOKIE = "rn_refresh";
    private final AuthService auth;
    private final AccountService accounts;
    private final boolean secureCookie;

    public AuthController(AuthService auth, AccountService accounts, @Value("${railnova.cookie.secure}") boolean secureCookie) {
        this.auth = auth;
        this.accounts = accounts;
        this.secureCookie = secureCookie;
    }

    @PostMapping("/register")
    public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest req, HttpServletRequest http) {
        UserResponse created = auth.register(req, http.getRemoteAddr());
        accounts.sendVerification(created.id());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req, HttpServletRequest http) {
        return withCookie(auth.login(req, http.getRemoteAddr(), http.getHeader("User-Agent")));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(@CookieValue(name = COOKIE, required = false) String token, HttpServletRequest http) {
        return withCookie(auth.refresh(token, http.getRemoteAddr(), http.getHeader("User-Agent")));
    }

    public record ReverifyRequest(@NotBlank(message = "Enter your password.") String password) {}

    /** Needs a signed-in passenger. Returns a five-minute proof that they just confirmed their password. */
    @PostMapping("/reverify")
    public AuthService.Reverified reverify(@Valid @RequestBody ReverifyRequest req, HttpServletRequest http) {
        return auth.reverify(CurrentUser.id(), req.password(), http.getRemoteAddr());
    }

    public record TokenRequest(@NotBlank(message = "This link is not valid.") @Size(max = 200) String token) {}
    public record ForgotRequest(@NotBlank(message = "Enter your email address.") @Size(max = 254) String email) {}
    public record ResetRequest(
            @NotBlank(message = "This link is not valid.") @Size(max = 200) String token,
            @NotBlank(message = "Create a password.") @Size(min = 10, max = 72, message = "Password must be 10 to 72 characters.")
            @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Password must include a letter and a number.") String newPassword) {}

    @PostMapping("/verify-email")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void verifyEmail(@Valid @RequestBody TokenRequest req) { accounts.verifyEmail(req.token()); }

    @PostMapping("/resend-verification")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resendVerification() { accounts.sendVerification(CurrentUser.id()); }

    /** Same answer whether or not the email has an account. */
    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public java.util.Map<String, String> forgot(@Valid @RequestBody ForgotRequest req, HttpServletRequest http) {
        accounts.forgotPassword(req.email(), http.getRemoteAddr());
        return java.util.Map.of("message", "If that email has an account, we have sent a link to reset the password.");
    }

    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset(@Valid @RequestBody ResetRequest req, HttpServletRequest http) { accounts.resetPassword(req.token(), req.newPassword(), http.getRemoteAddr()); }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@CookieValue(name = COOKIE, required = false) String token, HttpServletRequest http) {
        auth.logout(token, http.getRemoteAddr());
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString()).build();
    }

    private ResponseEntity<AuthResponse> withCookie(AuthService.Session s) {
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, cookie(s.refreshToken(), s.refreshTtl()).toString()).body(s.body());
    }

    private ResponseCookie cookie(String value, Duration maxAge) {
        return ResponseCookie.from(COOKIE, value).httpOnly(true).secure(secureCookie).sameSite("Strict")
                .path("/api/v1/auth").maxAge(maxAge).build();
    }
}
