package com.railnova.mail;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
public class SmtpMailer implements Mailer {
    private static final Logger log = LoggerFactory.getLogger(SmtpMailer.class);
    private final JavaMailSender sender;
    private final String from;
    private final boolean enabled;

    public SmtpMailer(JavaMailSender sender, @Value("${railnova.mail.from}") String from, @Value("${railnova.mail.enabled}") boolean enabled) {
        this.sender = sender;
        this.from = from;
        this.enabled = enabled;
    }

    @Override
    public void send(String to, String subject, String text) {
        if (!enabled) { log.info("Mail is turned off. Would have sent \"{}\" to {}", subject, to); return; }
        try {
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(from);
            m.setTo(to);
            m.setSubject(subject);
            m.setText(text);
            sender.send(m);
        } catch (RuntimeException e) {
            // Never include the message text in the log: it contains a one-time link.
            log.warn("Could not send \"{}\" to {}: {}", subject, to, e.getMessage());
        }
    }
}
