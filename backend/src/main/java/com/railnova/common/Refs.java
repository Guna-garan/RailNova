package com.railnova.common;

import java.security.SecureRandom;

/** Human-friendly references. Letters that look alike (O/0, I/1) are left out so they are easy to read aloud. */
public final class Refs {
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private Refs() {}

    /** Prototype references are clearly marked so they can never be mistaken for official PNRs. */
    public static String booking() { return "RN-DEMO-" + random(8); }

    public static String ticket() { return "RN-T-" + random(10); }

    public static String random(int length) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < length; i++) sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        return sb.toString();
    }
}
