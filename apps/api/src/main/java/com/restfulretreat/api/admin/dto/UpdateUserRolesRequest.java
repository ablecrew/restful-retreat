package com.restfulretreat.api.admin.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Set;

public record UpdateUserRolesRequest(
        @NotNull @Size(max = 3) Set<String> addRoles,
        @NotNull @Size(max = 3) Set<String> removeRoles
) {}
