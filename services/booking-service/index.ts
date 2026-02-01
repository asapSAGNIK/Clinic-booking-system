/**
 * Booking Service
 * Port: 3004
 * 
 * Finalizes or fails bookings:
 * - Generates reference ID on success
 * - Updates status to CONFIRMED/FAILED
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import { BookingStatus } from '../shared/types';
import { getBooking, updateBooking } from '../shared/database';
import { log, generateReferenceId } from '../shared/utils';

const PORT = 3004;
const app = express();
app.use(cors());
app.use(express.json());

// POST /finalize - Finalize booking with reference ID
app.post('/finalize', (req: Request, res: Response) => {
    const { bookingId } = req.body;

    log('booking-service', 'Finalizing booking', { bookingId });

    const booking = getBooking(bookingId);
    if (!booking) {
        return res.json({ success: false, error: 'Booking not found' });
    }

    // Generate reference ID
    const referenceId = generateReferenceId();

    // Update booking to confirmed
    updateBooking(bookingId, {
        status: BookingStatus.CONFIRMED,
        referenceId
    });

    log('booking-service', 'Booking confirmed', {
        bookingId,
        referenceId,
        finalPrice: booking.finalPrice
    });

    res.json({
        success: true,
        referenceId,
        status: BookingStatus.CONFIRMED
    });
});

// POST /fail - Mark booking as failed
app.post('/fail', (req: Request, res: Response) => {
    const { bookingId, reason } = req.body;

    log('booking-service', 'Marking booking as failed', { bookingId, reason });

    const booking = getBooking(bookingId);
    if (!booking) {
        return res.json({ success: false, error: 'Booking not found' });
    }

    // Update booking to failed
    updateBooking(bookingId, {
        status: BookingStatus.FAILED,
        errorMessage: reason || 'Booking failed'
    });

    log('booking-service', 'Booking marked as failed', { bookingId, reason });

    res.json({ success: true, status: BookingStatus.FAILED });
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'booking-service', port: PORT });
});

// Start server
app.listen(PORT, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  📋 Booking Service');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  Running on: http://localhost:${PORT}`);
    console.log('');
    console.log('  Endpoints:');
    console.log('    POST /finalize  - Finalize booking with reference ID');
    console.log('    POST /fail      - Mark booking as failed');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
});
