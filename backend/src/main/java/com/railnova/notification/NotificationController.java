package com.railnova.notification;

import com.railnova.exception.ApiException;
import com.railnova.reservation.ReservationModels.PageOf;
import com.railnova.security.CurrentUser;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {
    private final NotificationService notifications;

    public NotificationController(NotificationService notifications) { this.notifications = notifications; }

    @GetMapping
    public PageOf<NotificationService.NotificationDto> list(@RequestParam(defaultValue = "false") boolean unread,
                                                            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return notifications.list(CurrentUser.id(), unread, page, size);
    }

    @GetMapping("/count")
    public Map<String, Integer> count() { return Map.of("unread", notifications.unreadCount(CurrentUser.id())); }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@PathVariable UUID id) {
        if (!notifications.markRead(CurrentUser.id(), id)) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "We could not find that notification.");
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void readAll() { notifications.markAllRead(CurrentUser.id()); }
}
