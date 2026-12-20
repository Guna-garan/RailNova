package com.railnova.mail;

/** Sends one plain-text email. Implementations must never throw: a mail problem must not break sign-up or reveal whether an account exists. */
public interface Mailer {
    void send(String to, String subject, String text);
}
