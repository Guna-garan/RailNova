package com.railnova;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class RailNovaApplication {
    public static void main(String[] args) {
        SpringApplication.run(RailNovaApplication.class, args);
    }
}
