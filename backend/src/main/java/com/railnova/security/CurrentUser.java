package com.railnova.security;

import com.railnova.exception.ApiException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/** The only way services learn who is calling. Identity is taken from the verified token. */
public final class CurrentUser {
    private CurrentUser() {}

    public static AuthenticatedUser get() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a != null && a.getPrincipal() instanceof AuthenticatedUser u) return u;
        throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Please sign in to continue.");
    }

    public static UUID id() { return get().id(); }
}
