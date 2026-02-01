/**
 * Quota Service
 * Port: 3001
 * 
 * Handles R1 discount quota management:
 * - Checks if booking qualifies for R1 discount
 * - Reserves quota slot
 * - Releases quota on compensation
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import { BookingStatus, DailyQuota } from '../shared/types';
import { getBooking, updateBooking, getQuota, saveQuota, getConfig } from '../shared/database';
import { log, getCurrentDateIST, qualifiesForR1Discount } from '../shared/utils';

const PORT = 3001;
const app = express();
app.use(cors());
app.use(express.json());

// POST /check-quota - Check and reserve quota
app.post('/check-quota', (req: Request, res: Response) => {
    const { bookingId } = req.body;

    log('quota-service', 'Checking R1 discount quota', { bookingId });

    const booking = getBooking(bookingId);
    if (!booking) {
        return res.json({ success: false, error: 'Booking not found' });
    }

    const config = getConfig();
    const today = getCurrentDateIST();

    // Get or create today's quota
    let quota = getQuota(today);
    if (!quota) {
        quota = { date: today, count: 0, limit: config.dailyQuotaLimit, reservations: {} };
        saveQuota(quota);
    }

    // Check if booking qualifies for R1 discount
    if (!qualifiesForR1Discount(booking.user, booking.basePrice)) {
        log('quota-service', 'Booking does not qualify for R1 discount', { bookingId });

        updateBooking(bookingId, {
            status: BookingStatus.QUOTA_RESERVED,
            quotaConsumed: false
        });

        return res.json({ success: true, quotaConsumed: false });
    }

    // Check quota availability
    if (quota.count >= quota.limit) {
        log('quota-service', 'Daily discount quota exhausted', {
            bookingId, count: quota.count, limit: quota.limit
        });

        updateBooking(bookingId, {
            status: BookingStatus.FAILED,
            errorMessage: 'Daily discount quota reached. Please try again tomorrow.'
        });

        return res.json({
            success: false,
            error: 'Daily discount quota reached. Please try again tomorrow.'
        });
    }

    // Reserve quota
    quota.count++;
    quota.reservations[bookingId] = new Date().toISOString();
    saveQuota(quota);

    log('quota-service', 'Quota reserved successfully', { bookingId, newCount: quota.count });

    updateBooking(bookingId, {
        status: BookingStatus.QUOTA_RESERVED,
        quotaConsumed: true
    });

    res.json({ success: true, quotaConsumed: true, newCount: quota.count });
});

// POST /compensate - Release reserved quota
app.post('/compensate', (req: Request, res: Response) => {
    const { bookingId, reason } = req.body;

    log('quota-service', 'Compensation requested - releasing quota', { bookingId, reason });

    const booking = getBooking(bookingId);
    if (!booking || !booking.quotaConsumed) {
        log('quota-service', 'No quota to release', { bookingId });
        return res.json({ success: true, message: 'No quota to release' });
    }

    const today = getCurrentDateIST();
    const quota = getQuota(today);

    if (quota && quota.reservations[bookingId]) {
        quota.count = Math.max(0, quota.count - 1);
        delete quota.reservations[bookingId];
        saveQuota(quota);

        log('quota-service', 'Quota released successfully', { bookingId, newCount: quota.count });
    }

    updateBooking(bookingId, { quotaConsumed: false });

    res.json({ success: true, message: 'Quota released' });
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'quota-service', port: PORT });
});

// Start server
app.listen(PORT, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  📊 Quota Service');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  Running on: http://localhost:${PORT}`);
    console.log('');
    console.log('  Endpoints:');
    console.log('    POST /check-quota  - Check and reserve quota');
    console.log('    POST /compensate   - Release reserved quota');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
});
