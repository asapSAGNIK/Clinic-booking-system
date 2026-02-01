/**
 * Pricing Service
 * Port: 3003
 * 
 * Calculates final price with discounts:
 * - R1 (12%): Female birthday OR base price > 1000
 * - R2 (3%): If today is a holiday
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import { BookingStatus } from '../shared/types';
import { getBooking, updateBooking, getConfig } from '../shared/database';
import { log, qualifiesForR1Discount } from '../shared/utils';

const PORT = 3003;
const app = express();
app.use(cors());
app.use(express.json());

// POST /calculate-price - Calculate final price with discounts
app.post('/calculate-price', (req: Request, res: Response) => {
    const { bookingId } = req.body;

    log('pricing-service', 'Calculating final price', { bookingId });

    const booking = getBooking(bookingId);
    if (!booking) {
        return res.json({ success: false, error: 'Booking not found' });
    }

    const config = getConfig();

    // Simulate pricing failure if configured
    if (config.simulatePricingFailure) {
        log('pricing-service', 'Pricing calculation failed (simulated)', { bookingId });

        return res.json({
            success: false,
            error: 'System error while processing booking',
            compensationRequired: true
        });
    }

    let finalPrice = booking.basePrice;
    let r1Applied = false;
    let r2Applied = false;
    let r1Amount = 0;
    let r2Amount = 0;

    // R1 Discount (12%) - if qualified and quota was consumed
    if (qualifiesForR1Discount(booking.user, booking.basePrice) && booking.quotaConsumed) {
        r1Applied = true;
        r1Amount = Math.round(booking.basePrice * 0.12 * 100) / 100;
        finalPrice -= r1Amount;
        log('pricing-service', 'R1 discount applied (12%)', { bookingId, r1Amount });
    }

    // R2 Discount (3%) - if holiday and no API error
    if (booking.isHoliday && !booking.holidayApiError) {
        r2Applied = true;
        r2Amount = Math.round(booking.basePrice * 0.03 * 100) / 100;
        finalPrice -= r2Amount;
        log('pricing-service', 'R2 holiday discount applied (3%)', { bookingId, r2Amount });
    }

    finalPrice = Math.round(finalPrice * 100) / 100;

    // Update booking with pricing
    updateBooking(bookingId, {
        status: BookingStatus.PRICING_DONE,
        finalPrice,
        discountsApplied: { r1: r1Applied, r2: r2Applied },
        discountBreakdown: { r1Amount, r2Amount }
    });

    log('pricing-service', 'Pricing calculated', {
        bookingId,
        basePrice: booking.basePrice,
        finalPrice,
        r1Applied,
        r2Applied
    });

    res.json({
        success: true,
        finalPrice,
        discountsApplied: { r1: r1Applied, r2: r2Applied },
        discountBreakdown: { r1Amount, r2Amount }
    });
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'pricing-service', port: PORT });
});

// Start server
app.listen(PORT, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  💰 Pricing Service');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  Running on: http://localhost:${PORT}`);
    console.log('');
    console.log('  Endpoints:');
    console.log('    POST /calculate-price  - Calculate final price with discounts');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
});
