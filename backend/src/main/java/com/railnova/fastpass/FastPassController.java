package com.railnova.fastpass;

import com.railnova.fastpass.FastPassModels.*;
import com.railnova.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/fastpass")
public class FastPassController {
    private final FastPassService plans;

    public FastPassController(FastPassService plans) { this.plans = plans; }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PlanResponse create(@Valid @RequestBody PlanRequest req) { return plans.create(CurrentUser.id(), req); }

    @GetMapping
    public List<PlanResponse> list() { return plans.list(CurrentUser.id()); }

    @GetMapping("/{id}")
    public PlanResponse get(@PathVariable UUID id) { return plans.get(CurrentUser.id(), id); }

    @PutMapping("/{id}")
    public PlanResponse update(@PathVariable UUID id, @Valid @RequestBody PlanRequest req) { return plans.update(CurrentUser.id(), id, req); }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) { plans.delete(CurrentUser.id(), id); }
}
