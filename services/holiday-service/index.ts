/**
 * Holiday Service
 * Port: 3002
 * 
 * Checks if today is an Indian national holiday.
 * Simulates third-party API call (Calendarific).
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import { BookingStatus } from '../shared/types';
import { getBooking, updateBooking, getConfig } from '../shared/database';
import { log } from '../shared/utils';

const PORT = 3002;
const app = express();
app.use(cors());
app.use(express.json());

// POST /check-holiday - Check if today is a holiday
app.post('/check-holiday', (req: Request, res: Response) => {
    const { bookingId } = req.body;

    log('holiday-service', 'Checking for Indian national holiday', { bookingId });

    const booking = getBooking(bookingId);
    if (!booking) {
        return res.json({ success: false, error: 'Booking not found' });
    }

    const config = getConfig();

    // Simulate API failure if configured
    if (config.simulateHolidayApiFailure) {
        log('holiday-service', 'Holiday API call failed (simulated)', { bookingId });

        updateBooking(bookingId, {
            status: BookingStatus.HOLIDAY_CHECKED,
            isHoliday: false,
            holidayApiError: true
        });

        // Return success but with apiError flag - graceful degradation
        return res.json({
            success: true,
            isHoliday: false,
            apiError: true,
            message: 'Holiday API failed, proceeding without R2 discount'
        });
    }

    // Check if it's a holiday (simulated via config)
    const isHoliday = config.isHoliday;

    if (isHoliday) {
        log('holiday-service', 'Today is a holiday', { bookingId, holidayName: 'Republic Day' });
    } else {
        log('holiday-service', 'Not a holiday today', { bookingId });
    }

    updateBooking(bookingId, {
        status: BookingStatus.HOLIDAY_CHECKED,
        isHoliday,
        holidayApiError: false
    });

    res.json({
        success: true,
        isHoliday,
        apiError: false
    });
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'holiday-service', port: PORT });
});

// Start server
app.listen(PORT, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  🎉 Holiday Service');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  Running on: http://localhost:${PORT}`);
    console.log('');
    console.log('  Endpoints:');
    console.log('    POST /check-holiday  - Check if today is a holiday');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
});
