/**
 * Local Development Server
 * 
 * This is a standalone Express server that simulates the entire SAGA workflow
 * locally without needing GCP or Firebase emulators.
 * 
 * Features:
 * - In-memory Firestore (using a simple object store)
 * - In-memory Pub/Sub (using EventEmitter)
 * - All business logic from Cloud Functions
 * - Same endpoints as production
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { EventEmitter } from 'events';

// ============================================================================
// Types (inline for simplicity)
// ============================================================================

interface User {
    name: string;
    gender: 'M' | 'F';
    dateOfBirth: string;
}

interface MedicalService {
    id: string;
    name: string;
    description: string;
    basePrice: number;
    gender: 'M' | 'F' | 'ALL';
}

enum BookingStatus {
    PENDING = 'PENDING',
    PROCESSING = 'PROCESSING',
    CONFIRMED = 'CONFIRMED',
    FAILED = 'FAILED'
}

interface Booking {
    id: string;
    user: User;
    services: MedicalService[];
    basePrice: number;
    finalPrice: number;
    discountsApplied: { r1: boolean; r2: boolean };
    discountBreakdown: { r1Amount: number; r2Amount: number };
    status: BookingStatus;
    errorMessage?: string;
    referenceId?: string;
    createdAt: string;
    updatedAt: string;
}

interface DailyQuota {
    date: string;
    count: number;
    limit: number;
    reservations: { [bookingId: string]: string };
}

// ============================================================================
// Medical Services Data
// ============================================================================

const SERVICES: MedicalService[] = [
    { id: "srv_001", name: "General Health Checkup", description: "Comprehensive health screening", basePrice: 800, gender: "ALL" },
    { id: "srv_002", name: "Blood Test - Complete", description: "CBC and metabolic panel", basePrice: 500, gender: "ALL" },
    { id: "srv_003", name: "X-Ray - Chest", description: "Chest X-ray", basePrice: 600, gender: "ALL" },
    { id: "srv_004", name: "ECG", description: "Electrocardiogram", basePrice: 400, gender: "ALL" },
    { id: "srv_005", name: "Diabetes Screening", description: "Fasting blood sugar and HbA1c", basePrice: 350, gender: "ALL" },
    { id: "srv_006", name: "Thyroid Function Test", description: "TSH, T3, T4 levels", basePrice: 450, gender: "ALL" },
    { id: "srv_007", name: "Prostate Screening (PSA)", description: "Prostate-specific antigen test", basePrice: 700, gender: "M" },
    { id: "srv_008", name: "Testosterone Level Test", description: "Male hormone assessment", basePrice: 550, gender: "M" },
    { id: "srv_009", name: "Gynecological Consultation", description: "Women's health consultation", basePrice: 650, gender: "F" },
    { id: "srv_010", name: "Mammography", description: "Breast cancer screening", basePrice: 1200, gender: "F" },
    { id: "srv_011", name: "Pap Smear Test", description: "Cervical cancer screening", basePrice: 500, gender: "F" },
    { id: "srv_012", name: "Bone Density Scan", description: "Osteoporosis screening", basePrice: 850, gender: "F" },
    { id: "srv_013", name: "Ultrasound - Abdomen", description: "Abdominal ultrasound", basePrice: 900, gender: "ALL" },
    { id: "srv_014", name: "Liver Function Test", description: "Liver enzyme panel", basePrice: 400, gender: "ALL" },
    { id: "srv_015", name: "Kidney Function Test", description: "Creatinine and urea", basePrice: 350, gender: "ALL" }
];

// ============================================================================
// In-Memory Database
// ============================================================================

const db = {
    bookings: new Map<string, Booking>(),
    quotas: new Map<string, DailyQuota>(),
    events: [] as any[]
};

// ============================================================================
// In-Memory Event Bus (simulates Pub/Sub)
// ============================================================================

const eventBus = new EventEmitter();
eventBus.setMaxListeners(50);

// ============================================================================
// Configuration
// ============================================================================

const config = {
    dailyQuotaLimit: parseInt(process.env.DAILY_DISCOUNT_QUOTA || '100', 10),
    simulateHolidayApiFailure: process.env.SIMULATE_HOLIDAY_API_FAILURE === 'true',
    simulatePricingFailure: process.env.SIMULATE_PRICING_FAILURE === 'true',
    isHoliday: process.env.IS_HOLIDAY === 'true',
    port: parseInt(process.env.PORT || '3000', 10)
};

// ============================================================================
// Utility Functions
// ============================================================================

function getCurrentDateIST(): string {
    const now = new Date();
    // Convert to IST (UTC+5:30)
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(now.getTime() + istOffset);
    return istDate.toISOString().split('T')[0];
}

function isBirthday(dateOfBirth: string): boolean {
    const today = getCurrentDateIST();
    const [, todayMonth, todayDay] = today.split('-');
    const [, birthMonth, birthDay] = dateOfBirth.split('-');
    return todayMonth === birthMonth && todayDay === birthDay;
}

function qualifiesForR1Discount(user: User, basePrice: number): boolean {
    const isFemaleOnBirthday = user.gender === 'F' && isBirthday(user.dateOfBirth);
    const isHighValue = basePrice > 1000;
    return isFemaleOnBirthday || isHighValue;
}

function generateReferenceId(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `BK-${timestamp}-${random}`;
}

function log(component: string, message: string, data?: any) {
    const timestamp = new Date().toISOString();
    console.log(JSON.stringify({
        timestamp,
        component,
        message,
        ...data
    }));
}

// ============================================================================
// SAGA Event Handlers (simulating Cloud Functions)
// ============================================================================

// Handle booking.created -> Check quota
eventBus.on('booking.created', async (event: any) => {
    log('quota-service', 'Checking R1 discount quota', { bookingId: event.bookingId });

    await delay(500); // Simulate processing time

    const booking = db.bookings.get(event.bookingId);
    if (!booking) return;

    const today = getCurrentDateIST();
    let quota = db.quotas.get(today);

    if (!quota) {
        quota = { date: today, count: 0, limit: config.dailyQuotaLimit, reservations: {} };
        db.quotas.set(today, quota);
    }

    // Check if booking qualifies for R1 discount
    if (!qualifiesForR1Discount(booking.user, booking.basePrice)) {
        log('quota-service', 'Booking does not qualify for R1 discount', { bookingId: event.bookingId });
        eventBus.emit('quota.reserved', { ...event, quotaDate: today, quotaConsumed: false });
        return;
    }

    // Check quota availability
    if (quota.count >= quota.limit) {
        log('quota-service', 'Daily discount quota exhausted', {
            bookingId: event.bookingId,
            count: quota.count,
            limit: quota.limit
        });
        eventBus.emit('quota.failed', {
            ...event,
            reason: 'Daily discount quota reached. Please try again tomorrow.'
        });
        return;
    }

    // Reserve quota
    quota.count++;
    quota.reservations[event.bookingId] = new Date().toISOString();

    log('quota-service', 'Quota reserved successfully', {
        bookingId: event.bookingId,
        newCount: quota.count
    });

    eventBus.emit('quota.reserved', { ...event, quotaDate: today, quotaConsumed: true });
});

// Handle quota.failed -> Mark booking as failed
eventBus.on('quota.failed', async (event: any) => {
    log('booking-service', 'Marking booking as failed due to quota', { bookingId: event.bookingId });

    const booking = db.bookings.get(event.bookingId);
    if (booking) {
        booking.status = BookingStatus.FAILED;
        booking.errorMessage = event.reason;
        booking.updatedAt = new Date().toISOString();
    }

    eventBus.emit('booking.failed', { ...event, compensationRequired: false });
});

// Handle quota.reserved -> Check holiday
eventBus.on('quota.reserved', async (event: any) => {
    log('holiday-service', 'Checking for Indian national holiday', { bookingId: event.bookingId });

    await delay(300); // Simulate API call

    let isHoliday = false;
    let holidayName: string | undefined;
    let apiError = false;

    if (config.simulateHolidayApiFailure) {
        log('holiday-service', 'Holiday API call failed (simulated)', { bookingId: event.bookingId });
        apiError = true;
    } else if (config.isHoliday) {
        isHoliday = true;
        holidayName = 'Republic Day'; // Example
        log('holiday-service', 'Today is a holiday', { holidayName });
    } else {
        log('holiday-service', 'Not a holiday today', { bookingId: event.bookingId });
    }

    eventBus.emit('holiday.checked', { ...event, isHoliday, holidayName, apiError });
});

// Handle holiday.checked -> Calculate price
eventBus.on('holiday.checked', async (event: any) => {
    log('pricing-service', 'Calculating final price', {
        bookingId: event.bookingId,
        isHoliday: event.isHoliday
    });

    await delay(300);

    // Simulate pricing failure if configured
    if (config.simulatePricingFailure) {
        log('pricing-service', 'Pricing calculation failed (simulated)', { bookingId: event.bookingId });
        eventBus.emit('booking.failed', {
            ...event,
            reason: 'System error while processing booking',
            compensationRequired: true
        });
        return;
    }

    const booking = db.bookings.get(event.bookingId);
    if (!booking) return;

    let finalPrice = booking.basePrice;
    let r1Applied = false;
    let r2Applied = false;
    let r1Amount = 0;
    let r2Amount = 0;

    // R1 Discount (12%)
    if (qualifiesForR1Discount(booking.user, booking.basePrice)) {
        r1Applied = true;
        r1Amount = Math.round(booking.basePrice * 0.12 * 100) / 100;
        finalPrice -= r1Amount;
        log('pricing-service', 'R1 discount applied (12%)', { r1Amount });
    }

    // R2 Discount (3%) - only if holiday and no API error
    if (event.isHoliday && !event.apiError) {
        r2Applied = true;
        r2Amount = Math.round(booking.basePrice * 0.03 * 100) / 100;
        finalPrice -= r2Amount;
        log('pricing-service', 'R2 holiday discount applied (3%)', { r2Amount });
    }

    finalPrice = Math.round(finalPrice * 100) / 100;

    // Update booking
    booking.finalPrice = finalPrice;
    booking.discountsApplied = { r1: r1Applied, r2: r2Applied };
    booking.discountBreakdown = { r1Amount, r2Amount };
    booking.status = BookingStatus.PROCESSING;
    booking.updatedAt = new Date().toISOString();

    log('pricing-service', 'Pricing calculated', {
        bookingId: event.bookingId,
        basePrice: booking.basePrice,
        finalPrice,
        r1Applied,
        r2Applied
    });

    eventBus.emit('pricing.calculated', {
        ...event,
        finalPrice,
        discountsApplied: { r1: r1Applied, r2: r2Applied },
        discountBreakdown: { r1Amount, r2Amount }
    });
});

// Handle pricing.calculated -> Finalize booking
eventBus.on('pricing.calculated', async (event: any) => {
    log('booking-service', 'Finalizing booking', { bookingId: event.bookingId });

    await delay(200);

    const booking = db.bookings.get(event.bookingId);
    if (!booking) return;

    const referenceId = generateReferenceId();
    booking.status = BookingStatus.CONFIRMED;
    booking.referenceId = referenceId;
    booking.updatedAt = new Date().toISOString();

    log('booking-service', 'Booking confirmed', {
        bookingId: event.bookingId,
        referenceId,
        finalPrice: booking.finalPrice
    });

    eventBus.emit('booking.confirmed', { ...event, referenceId });
});

// Handle booking.failed -> Compensate quota if needed
eventBus.on('booking.failed', async (event: any) => {
    if (!event.compensationRequired) return;

    log('compensate-quota', 'Releasing reserved quota', { bookingId: event.bookingId });

    const today = getCurrentDateIST();
    const quota = db.quotas.get(today);

    if (quota && quota.reservations[event.bookingId]) {
        quota.count = Math.max(0, quota.count - 1);
        delete quota.reservations[event.bookingId];
        log('compensate-quota', 'Quota released successfully', { newCount: quota.count });
    }

    // Update booking status
    const booking = db.bookings.get(event.bookingId);
    if (booking && booking.status !== BookingStatus.FAILED) {
        booking.status = BookingStatus.FAILED;
        booking.errorMessage = event.reason;
        booking.updatedAt = new Date().toISOString();
    }
});

function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================================================
// Express Server
// ============================================================================

const app = express();
app.use(cors());
app.use(express.json());

// GET /services - Get available services
app.get('/services', (req: Request, res: Response) => {
    const gender = req.query.gender as string;

    if (!gender || (gender !== 'M' && gender !== 'F')) {
        return res.status(400).json({
            success: false,
            error: 'Gender parameter (M or F) is required'
        });
    }

    const availableServices = SERVICES.filter(s => s.gender === 'ALL' || s.gender === gender);

    log('api', 'Services fetched', { gender, count: availableServices.length });

    res.json({ success: true, data: availableServices });
});

// POST /booking - Create a new booking
app.post('/booking', (req: Request, res: Response) => {
    const { user, serviceIds } = req.body;
    const correlationId = uuidv4();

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
    const selectedServices = SERVICES.filter(s => serviceIds.includes(s.id));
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

    db.bookings.set(bookingId, booking);

    log('api', 'Booking created', { bookingId, basePrice, correlationId });

    // Trigger SAGA workflow
    eventBus.emit('booking.created', {
        bookingId,
        correlationId,
        user,
        serviceIds,
        basePrice
    });

    res.status(201).json({
        success: true,
        data: {
            bookingId,
            status: BookingStatus.PENDING,
            message: 'Booking request submitted. Please check status for updates.'
        }
    });
});

// GET /booking/:id - Get booking status
app.get('/booking/:id', (req: Request, res: Response) => {
    const bookingId = req.params.id;
    const booking = db.bookings.get(bookingId);

    if (!booking) {
        return res.status(404).json({
            success: false,
            error: 'Booking not found'
        });
    }

    log('api', 'Booking status fetched', { bookingId, status: booking.status });

    res.json({
        success: true,
        data: {
            booking,
            events: [] // Simplified - events are logged to console
        }
    });
});

// GET /quota - Get current quota status (for testing)
app.get('/quota', (req: Request, res: Response) => {
    const today = getCurrentDateIST();
    const quota = db.quotas.get(today) || {
        date: today,
        count: 0,
        limit: config.dailyQuotaLimit,
        reservations: {}
    };

    res.json({
        success: true,
        data: quota
    });
});

// POST /config - Update config (for testing scenarios)
app.post('/config', (req: Request, res: Response) => {
    const { dailyQuotaLimit, simulateHolidayApiFailure, simulatePricingFailure, isHoliday } = req.body;

    if (dailyQuotaLimit !== undefined) config.dailyQuotaLimit = dailyQuotaLimit;
    if (simulateHolidayApiFailure !== undefined) config.simulateHolidayApiFailure = simulateHolidayApiFailure;
    if (simulatePricingFailure !== undefined) config.simulatePricingFailure = simulatePricingFailure;
    if (isHoliday !== undefined) config.isHoliday = isHoliday;

    // Reset quota for testing
    if (dailyQuotaLimit !== undefined) {
        const today = getCurrentDateIST();
        const quota = db.quotas.get(today);
        if (quota) {
            quota.limit = dailyQuotaLimit;
        }
    }

    log('config', 'Configuration updated', config);

    res.json({ success: true, data: config });
});

// POST /reset - Reset database (for testing)
app.post('/reset', (req: Request, res: Response) => {
    db.bookings.clear();
    db.quotas.clear();
    db.events.length = 0;

    log('admin', 'Database reset');

    res.json({ success: true, message: 'Database reset successfully' });
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============================================================================
// Start Server
// ============================================================================

app.listen(config.port, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  🏥 Medical Clinic Booking System - Local Development Server');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  Server running at: http://localhost:${config.port}`);
    console.log('');
    console.log('  Endpoints:');
    console.log(`    GET  /services?gender=M|F     - List available services`);
    console.log(`    POST /booking                  - Create new booking`);
    console.log(`    GET  /booking/:id              - Get booking status`);
    console.log(`    GET  /quota                    - View quota status`);
    console.log(`    POST /config                   - Update test config`);
    console.log(`    POST /reset                    - Reset database`);
    console.log('');
    console.log('  Configuration:');
    console.log(`    Daily Quota Limit: ${config.dailyQuotaLimit}`);
    console.log(`    Holiday API Failure: ${config.simulateHolidayApiFailure}`);
    console.log(`    Pricing Failure: ${config.simulatePricingFailure}`);
    console.log(`    Is Holiday: ${config.isHoliday}`);
    console.log('');
    console.log('  Press Ctrl+C to stop');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
});
