/**
 * API Gateway Service
 * Port: 3000
 * 
 * This is the entry point. CLI talks to this service.
 * It orchestrates the SAGA by calling other services via HTTP.
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import {
    Booking, BookingStatus, SERVICE_URLS, SERVICES_CATALOG
} from '../shared/types';
import {
    saveBooking, getBooking, getConfig, updateConfig, resetDatabase, readDatabase
} from '../shared/database';
import { log, getCurrentDateIST } from '../shared/utils';

const PORT = 3000;
const app = express();
app.use(cors());
app.use(express.json());

// GET /services - Get available services filtered by gender
app.get('/services', (req: Request, res: Response) => {
    const gender = req.query.gender as string;

    if (!gender || (gender !== 'M' && gender !== 'F')) {
        return res.status(400).json({
            success: false,
            error: 'Gender parameter (M or F) is required'
        });
    }

    const availableServices = SERVICES_CATALOG.filter(
        s => s.gender === 'ALL' || s.gender === gender
    );

    log('api-gateway', 'Services fetched', { gender, count: availableServices.length });

    res.json({ success: true, data: availableServices });
});

// POST /booking - Create a new booking and start SAGA
app.post('/booking', async (req: Request, res: Response) => {
    const { user, serviceIds } = req.body;

    // Validation
    if (!user || !serviceIds || serviceIds.length === 0) {
        return res.status(400).json({
            success: false,
            error: 'User details and at least one service are required'
        });
    }

    if (!user.name || !user.gender || !user.dateOfBirth) {
        return res.status(400).json({
            success: false,
            error: 'Name, gender, and date of birth are required'
        });
    }

    // Validate services
    const selectedServices = SERVICES_CATALOG.filter(s => serviceIds.includes(s.id));
    if (selectedServices.length !== serviceIds.length) {
        return res.status(400).json({
            success: false,
            error: 'One or more invalid service IDs'
        });
    }

    // Validate gender-specific services
    const invalidServices = selectedServices.filter(
        s => s.gender !== 'ALL' && s.gender !== user.gender
    );
    if (invalidServices.length > 0) {
        return res.status(400).json({
            success: false,
            error: `Services not available for gender ${user.gender}`
        });
    }

    // Calculate base price
    const basePrice = selectedServices.reduce((sum, s) => sum + s.basePrice, 0);

    // Create booking
    const bookingId = uuidv4();
    const now = new Date().toISOString();

    const booking: Booking = {
        id: bookingId,
        user,
        services: selectedServices,
        basePrice,
        finalPrice: 0,
        discountsApplied: { r1: false, r2: false },
        discountBreakdown: { r1Amount: 0, r2Amount: 0 },
        status: BookingStatus.PENDING,
        createdAt: now,
        updatedAt: now
    };

    // Save booking to shared database
    saveBooking(booking);

    log('api-gateway', 'Booking created, starting SAGA', { bookingId, basePrice });

    // Return immediately, start SAGA in background
    res.status(201).json({
        success: true,
        data: {
            bookingId,
            status: BookingStatus.PENDING,
            message: 'Booking request submitted. Please check status for updates.'
        }
    });

    // Start SAGA workflow asynchronously
    startSagaWorkflow(bookingId);
});

// Helper function to delay execution
function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// SAGA Workflow - calls each service in sequence with delays for demo visibility
async function startSagaWorkflow(bookingId: string): Promise<void> {
    const DEMO_DELAY = 1500; // 1.5 seconds between each step for visible progress

    try {
        // Small initial delay so CLI can start polling
        await delay(500);

        // Step 1: Quota Service
        log('api-gateway', 'Calling Quota Service', { bookingId });
        const quotaResponse = await axios.post(`${SERVICE_URLS.QUOTA_SERVICE}/check-quota`, { bookingId });

        if (!quotaResponse.data.success) {
            log('api-gateway', 'Quota check failed', { bookingId, error: quotaResponse.data.error });
            return;
        }

        // Delay so CLI can see QUOTA_RESERVED state
        await delay(DEMO_DELAY);

        // Step 2: Holiday Service
        log('api-gateway', 'Calling Holiday Service', { bookingId });
        const holidayResponse = await axios.post(`${SERVICE_URLS.HOLIDAY_SERVICE}/check-holiday`, { bookingId });

        if (!holidayResponse.data.success) {
            log('api-gateway', 'Holiday check failed, triggering compensation', { bookingId });
            await triggerCompensation(bookingId, 'Holiday service error');
            return;
        }

        // Delay so CLI can see HOLIDAY_CHECKED state
        await delay(DEMO_DELAY);

        // Step 3: Pricing Service
        log('api-gateway', 'Calling Pricing Service', { bookingId });
        const pricingResponse = await axios.post(`${SERVICE_URLS.PRICING_SERVICE}/calculate-price`, { bookingId });

        if (!pricingResponse.data.success) {
            log('api-gateway', 'Pricing failed, triggering compensation', { bookingId });
            await triggerCompensation(bookingId, 'Pricing service error');
            return;
        }

        // Delay so CLI can see PRICING_DONE state
        await delay(DEMO_DELAY);

        // Step 4: Booking Service (Finalize)
        log('api-gateway', 'Calling Booking Service', { bookingId });
        const bookingResponse = await axios.post(`${SERVICE_URLS.BOOKING_SERVICE}/finalize`, { bookingId });

        if (!bookingResponse.data.success) {
            log('api-gateway', 'Finalization failed, triggering compensation', { bookingId });
            await triggerCompensation(bookingId, 'Booking finalization error');
            return;
        }

        log('api-gateway', 'SAGA completed successfully', { bookingId });

    } catch (error: any) {
        log('api-gateway', 'SAGA workflow error', { bookingId, error: error.message });
        await triggerCompensation(bookingId, error.message);
    }
}

// Compensation - undo what was done
async function triggerCompensation(bookingId: string, reason: string): Promise<void> {
    log('api-gateway', 'Triggering compensation', { bookingId, reason });

    try {
        // Call quota service to release if reserved
        await axios.post(`${SERVICE_URLS.QUOTA_SERVICE}/compensate`, { bookingId, reason });

        // Call booking service to mark as failed
        await axios.post(`${SERVICE_URLS.BOOKING_SERVICE}/fail`, { bookingId, reason });
    } catch (error: any) {
        log('api-gateway', 'Compensation error', { bookingId, error: error.message });
    }
}

// GET /booking/:id - Get booking status
app.get('/booking/:id', (req: Request, res: Response) => {
    const bookingId = req.params.id;
    const booking = getBooking(bookingId);

    if (!booking) {
        return res.status(404).json({
            success: false,
            error: 'Booking not found'
        });
    }

    log('api-gateway', 'Booking status fetched', { bookingId, status: booking.status });

    res.json({
        success: true,
        data: { booking }
    });
});

// GET /quota - Get current quota status
app.get('/quota', (req: Request, res: Response) => {
    const db = readDatabase();
    const today = getCurrentDateIST();
    const config = getConfig();
    const quota = db.quotas[today] || { date: today, count: 0, limit: config.dailyQuotaLimit, reservations: {} };

    res.json({ success: true, data: quota });
});

// POST /config - Update configuration
app.post('/config', (req: Request, res: Response) => {
    const updates = req.body;
    const newConfig = updateConfig(updates);
    log('api-gateway', 'Configuration updated', newConfig);
    res.json({ success: true, data: newConfig });
});

// POST /reset - Reset database
app.post('/reset', (req: Request, res: Response) => {
    resetDatabase();
    log('api-gateway', 'Database reset');
    res.json({ success: true, message: 'Database reset successfully' });
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'api-gateway', port: PORT });
});

// Start server
app.listen(PORT, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  🌐 API Gateway Service');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  Running on: http://localhost:${PORT}`);
    console.log('');
    console.log('  Endpoints:');
    console.log('    GET  /services?gender=M|F  - List services');
    console.log('    POST /booking              - Create booking');
    console.log('    GET  /booking/:id          - Get status');
    console.log('    GET  /quota                - View quota');
    console.log('    POST /config               - Update config');
    console.log('    POST /reset                - Reset database');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
});
