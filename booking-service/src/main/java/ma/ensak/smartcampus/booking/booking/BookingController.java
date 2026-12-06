package ma.ensak.smartcampus.booking.booking;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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

    @GetMapping("/me")
    public List<BookingView> myBookings(CurrentUser user) {
        return bookingService.myBookings(user).stream().map(BookingView::of).toList();
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<BookingView> allBookings() {
        return bookingService.allBookings().stream().map(BookingView::of).toList();
    }

    @GetMapping("/occupancy")
    public List<OccupancyView> occupancy(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return bookingService.occupancy(date).stream().map(OccupancyView::of).toList();
    }

    @PostMapping("/{id}/cancel")
    public BookingView cancel(@PathVariable Long id, CurrentUser user) {
        return BookingView.of(bookingService.cancel(user, id));
    }
}
