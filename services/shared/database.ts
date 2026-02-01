/**
 * Shared File-Based Database
 * All services read/write to the same JSON file for shared state
 */

import * as fs from 'fs';
import * as path from 'path';
import { Database, Booking, DailyQuota } from './types';

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'database.json');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize empty database if not exists
function initDatabase(): Database {
    return {
        bookings: {},
        quotas: {},
        config: {
            dailyQuotaLimit: 100,
            simulateHolidayApiFailure: false,
            simulatePricingFailure: false,
            isHoliday: false
        }
    };
}

// Read database
export function readDatabase(): Database {
    try {
        if (!fs.existsSync(DB_PATH)) {
            const db = initDatabase();
            writeDatabase(db);
            return db;
        }
        const data = fs.readFileSync(DB_PATH, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading database:', error);
        return initDatabase();
    }
}

// Write database
export function writeDatabase(db: Database): void {
    try {
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    } catch (error) {
        console.error('Error writing database:', error);
    }
}

// Booking operations
export function getBooking(id: string): Booking | null {
    const db = readDatabase();
    return db.bookings[id] || null;
}

export function saveBooking(booking: Booking): void {
    const db = readDatabase();
    db.bookings[booking.id] = booking;
    writeDatabase(db);
}

export function updateBooking(id: string, updates: Partial<Booking>): Booking | null {
    const db = readDatabase();
    if (!db.bookings[id]) return null;
    db.bookings[id] = { ...db.bookings[id], ...updates, updatedAt: new Date().toISOString() };
    writeDatabase(db);
    return db.bookings[id];
}

// Quota operations
export function getQuota(date: string): DailyQuota | null {
    const db = readDatabase();
    return db.quotas[date] || null;
}

export function saveQuota(quota: DailyQuota): void {
    const db = readDatabase();
    db.quotas[quota.date] = quota;
    writeDatabase(db);
}

// Config operations
export function getConfig() {
    const db = readDatabase();
    return db.config;
}

export function updateConfig(updates: Partial<Database['config']>): Database['config'] {
    const db = readDatabase();
    db.config = { ...db.config, ...updates };
    writeDatabase(db);
    return db.config;
}

// Reset database
export function resetDatabase(): void {
    writeDatabase(initDatabase());
}
