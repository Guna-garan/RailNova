package com.railnova.accessibility;

import com.railnova.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users/me/accessibility")
public class AccessibilityController {
    public record Prefs(boolean screenReaderMode, boolean voiceGuidance, boolean textToSpeech, boolean highContrast,
                        boolean largeText, boolean reducedMotion,
                        @Pattern(regexp = "en|ta|hi", message = "Choose English, Tamil or Hindi.") String language,
                        @DecimalMin("0.5") @DecimalMax("2.0") BigDecimal speechRate) {}

    private final JdbcTemplate jdbc;

    public AccessibilityController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping
    public Prefs get() {
        UUID id = CurrentUser.id();
        return jdbc.query("select * from user_accessibility_preferences where user_id = ?",
                (rs, n) -> new Prefs(rs.getBoolean("screen_reader_mode"), rs.getBoolean("voice_guidance"),
                        rs.getBoolean("text_to_speech"), rs.getBoolean("high_contrast"), rs.getBoolean("large_text"),
                        rs.getBoolean("reduced_motion"), rs.getString("language"), rs.getBigDecimal("speech_rate")), id)
                .stream().findFirst()
                .orElse(new Prefs(false, false, false, false, false, false, "en", BigDecimal.ONE));
    }

    @PutMapping
    public Prefs put(@Valid @RequestBody Prefs p) {
        UUID id = CurrentUser.id();
        jdbc.update("""
            insert into user_accessibility_preferences
              (user_id, screen_reader_mode, voice_guidance, text_to_speech, high_contrast, large_text, reduced_motion, language, speech_rate)
            values (?,?,?,?,?,?,?,?,?)
            on conflict (user_id) do update set screen_reader_mode = excluded.screen_reader_mode,
              voice_guidance = excluded.voice_guidance, text_to_speech = excluded.text_to_speech,
              high_contrast = excluded.high_contrast, large_text = excluded.large_text,
              reduced_motion = excluded.reduced_motion, language = excluded.language, speech_rate = excluded.speech_rate
            """, id, p.screenReaderMode(), p.voiceGuidance(), p.textToSpeech(), p.highContrast(), p.largeText(),
                p.reducedMotion(), p.language() == null ? "en" : p.language(), p.speechRate() == null ? BigDecimal.ONE : p.speechRate());
        return get();
    }
}
