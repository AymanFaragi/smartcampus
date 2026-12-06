package ma.ensak.smartcampus.booking.booking;

import jakarta.validation.Valid;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import ma.ensak.smartcampus.common.security.CurrentUser;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingView book(@Valid @RequestBody BookingRequest request, CurrentUser user,
                            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization) {
        return BookingView.of(bookingService.book(user, request, authorization));
    }
}
