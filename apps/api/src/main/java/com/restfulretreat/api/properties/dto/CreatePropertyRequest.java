
package com.restfulretreat.api.properties.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Digits;

import java.math.BigDecimal;
import java.time.LocalTime;

public record CreatePropertyRequest(

        @NotBlank
        @Size(max = 200)
        String name,

        @Size(max = 10000)
        String description,

        @NotBlank
        @Pattern(regexp = "HOTEL|APARTMENT|HOUSE|VILLA|HOSTEL|GUESTHOUSE|COTTAGE|OTHER")
        String propertyType,

        @Size(max = 255)
        String addressLine,

        @NotBlank
        @Size(max = 100)
        String city,

        @Size(max = 100)
        String county,

        @NotBlank
        @Size(max = 100)
        String country,

        @Size(max = 20)
        String postalCode,

        @DecimalMin("-90.0")
        @DecimalMax("90.0")
        BigDecimal latitude,

        @DecimalMin("-180.0")
        @DecimalMax("180.0")
        BigDecimal longitude,

        @NotBlank
        @Pattern(regexp = "[A-Z]{3}")
        String currency,

        LocalTime checkInTime,

        LocalTime checkOutTime,

        @NotNull
        @DecimalMin("1")
        Integer maxGuests,

        @DecimalMin("0.00")
        @Digits(integer = 10, fraction = 2)
        BigDecimal wholePropertyPricePerNight
) {}
