package com.railnova.search;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.LocalDate;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Needs Docker. Exercises the real migrations, seed data and schedule generator. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class SearchFlowIT {
    @Container
    static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:16");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", pg::getJdbcUrl);
        r.add("spring.datasource.username", pg::getUsername);
        r.add("spring.datasource.password", pg::getPassword);
        r.add("railnova.jwt.secret", () -> Base64.getEncoder().encodeToString(new byte[48]));
    }

    @Autowired MockMvc mvc;

    private static String inDays(int n) { return LocalDate.now(SearchService.IST).plusDays(n).toString(); }

    @Test
    void stationAutocompleteMatchesNameAndCode() throws Exception {
        mvc.perform(get("/api/v1/stations/search").param("q", "madu"))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].code").value("MDU"));
        mvc.perform(get("/api/v1/stations/search").param("q", "MAS"))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].name").value("Chennai Central"));
    }

    @Test
    void searchFindsTheDayExpressWithClassesAndFares() throws Exception {
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", inDays(3)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.results[0].number").value("RN001"))
            .andExpect(jsonPath("$.results[0].departure.time").value("06:10"))
            .andExpect(jsonPath("$.results[0].durationMinutes").value(450))
            .andExpect(jsonPath("$.results[0].classes", hasSize(3)))
            .andExpect(jsonPath("$.dataSource", containsString("Prototype")));
    }

    @Test
    void overnightTrainArrivesOnTheNextDay() throws Exception {
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "CAPE").param("date", inDays(2)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.results[0].number").value("RN005"))
            .andExpect(jsonPath("$.results[0].arrivalDate").value(inDays(3)));
    }

    @Test
    void reverseDirectionFindsNothingOnAOneWayRoute() throws Exception {
        mvc.perform(get("/api/v1/trains/search").param("from", "CBE").param("to", "MS").param("date", inDays(1)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void classAndTimeFiltersApply() throws Exception {
        mvc.perform(get("/api/v1/trains/search").param("from", "MAS").param("to", "KPD").param("date", inDays(1))
                .param("travelClass", "1A"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", inDays(1))
                .param("departFrom", "18:00").param("departTo", "23:00"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
            .andExpect(jsonPath("$.results[0].number").value("RN005"));
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", inDays(1))
                .param("departFrom", "07:00").param("departTo", "12:00"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void badInputGetsPlainMessages() throws Exception {
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MS").param("date", inDays(1)))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("SAME_STATION"));
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", inDays(-1)))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("DATE_IN_PAST"));
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU").param("date", inDays(90)))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("DATE_TOO_FAR"));
        mvc.perform(get("/api/v1/trains/search").param("from", "MS").param("to", "MDU"))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/trains/not-a-uuid")).andExpect(status().isBadRequest());
    }

    @Test
    void trainDetailsAndScheduleListStopsInOrder() throws Exception {
        String id = com.jayway.jsonpath.JsonPath.read(
            mvc.perform(get("/api/v1/trains/lookup").param("q", "RN001")).andReturn().getResponse().getContentAsString(), "$[0].id");
        mvc.perform(get("/api/v1/trains/" + id))
            .andExpect(status().isOk()).andExpect(jsonPath("$.stops", hasSize(6)))
            .andExpect(jsonPath("$.stops[0].code").value("MS")).andExpect(jsonPath("$.stops[5].code").value("MDU"));
        mvc.perform(get("/api/v1/trains/" + id + "/schedule"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.upcoming", hasSize(14)));
    }
}
