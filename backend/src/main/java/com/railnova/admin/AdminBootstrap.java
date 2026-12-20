package com.railnova.admin;

import com.railnova.user.RoleRepository;
import com.railnova.user.User;
import com.railnova.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Creates the first administrator from ADMIN_EMAIL and ADMIN_PASSWORD, if both are set and the account does not exist yet. */
@Component
public class AdminBootstrap implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    private final UserRepository users;
    private final RoleRepository roles;
    private final PasswordEncoder encoder;
    private final String email, password;

    public AdminBootstrap(UserRepository users, RoleRepository roles, PasswordEncoder encoder,
                          @Value("${railnova.admin.email}") String email, @Value("${railnova.admin.password}") String password) {
        this.users = users; this.roles = roles; this.encoder = encoder; this.email = email; this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email == null || email.isBlank() || password == null || password.isBlank()) return;
        if (password.length() < 10 || password.length() > 72) { log.warn("ADMIN_PASSWORD must be 10 to 72 characters. No administrator was created."); return; }
        if (users.existsByEmailIgnoreCase(email.trim())) return;
        User u = new User(email.trim().toLowerCase(), encoder.encode(password), "Administrator");
        u.getRoles().add(roles.findByName("ADMIN").orElseThrow());
        u.getRoles().add(roles.findByName("PASSENGER").orElseThrow());
        users.save(u);
        log.info("Administrator account created for {}", email.trim());
    }
}
