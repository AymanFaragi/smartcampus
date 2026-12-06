package ma.ensak.smartcampus.booking.booking;

import java.time.LocalDate;
import java.time.LocalTime;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record BookingRequest(@NotNull Long roomId,
                             @NotNull LocalDate date,
                             @NotNull LocalTime start,
                             @NotNull LocalTime end,
                             @Min(1) int attendees,
                             @NotBlank @Size(max = 255) String purpose) {
}
