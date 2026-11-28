
package com.restfulretreat.api.rooms.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record UpdateRoomRequest(

        @NotBlank
        @Size(max = 150)
        String name,

        @Size(max = 2000)
        String description,

        @NotBlank
        @Pattern(regexp = "STANDARD|DELUXE|SUITE|DORMITORY|PRIVATE|ENTIRE_UNIT|OTHER")
        String roomType,

        @NotNull
        @Min(1)
        @Max(1000)
        Integer capacity,

        @NotNull
        @Min(1)
        @Max(10000)
        Integer quantity,

        @NotNull
        @DecimalMin("0.00")
        BigDecimal pricePerNight,

        @NotBlank
        @Pattern(regexp = "[A-Z]{3}")
        String currency
) {
}
