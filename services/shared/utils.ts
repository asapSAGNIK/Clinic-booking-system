/**
 * Shared Utility Functions
 */

import { User } from './types';

// Get current date in IST timezone
export function getCurrentDateIST(): string {
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(now.getTime() + istOffset);
    return istDate.toISOString().split('T')[0];
}

// Check if today is user's birthday
export function isBirthday(dateOfBirth: string): boolean {
    const today = getCurrentDateIST();
    const [, todayMonth, todayDay] = today.split('-');
    const [, birthMonth, birthDay] = dateOfBirth.split('-');
    return todayMonth === birthMonth && todayDay === birthDay;
}

// Check if user qualifies for R1 discount (12%)
export function qualifiesForR1Discount(user: User, basePrice: number): boolean {
    const isFemaleOnBirthday = user.gender === 'F' && isBirthday(user.dateOfBirth);
    const isHighValue = basePrice > 1000;
    return isFemaleOnBirthday || isHighValue;
}

// Generate booking reference ID
export function generateReferenceId(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `BK-${timestamp}-${random}`;
}

// Structured logging
export function log(service: string, message: string, data?: any): void {
    const timestamp = new Date().toISOString();
    console.log(JSON.stringify({
        timestamp,
        service,
        message,
        ...data
    }));
}
