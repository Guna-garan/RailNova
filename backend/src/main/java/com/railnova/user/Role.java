package com.railnova.user;

import jakarta.persistence.*;

@Entity
@Table(name = "roles")
public class Role {
    @Id private Short id;
    @Column(nullable = false, unique = true) private String name;

    protected Role() {}
    public Short getId() { return id; }
    public String getName() { return name; }
}
