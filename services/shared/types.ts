/**
 * Shared Types for all Microservices
 */

export interface User {
    name: string;
    gender: 'M' | 'F';
    dateOfBirth: string;
}

export interface MedicalService {
    id: string;
    name: string;
    description: string;
    basePrice: number;
    gender: 'M' | 'F' | 'ALL';
}

export enum BookingStatus {
    PENDING = 'PENDING',
    QUOTA_RESERVED = 'QUOTA_RESERVED',
    HOLIDAY_CHECKED = 'HOLIDAY_CHECKED',
    PRICING_DONE = 'PRICING_DONE',
    CONFIRMED = 'CONFIRMED',
    FAILED = 'FAILED'
}

export interface Booking {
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
    quotaConsumed?: boolean;
    isHoliday?: boolean;
    holidayApiError?: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface DailyQuota {
    date: string;
    count: number;
    limit: number;
    reservations: { [bookingId: string]: string };
}

export interface Database {
    bookings: { [id: string]: Booking };
    quotas: { [date: string]: DailyQuota };
    config: {
        dailyQuotaLimit: number;
        simulateHolidayApiFailure: boolean;
        simulatePricingFailure: boolean;
        isHoliday: boolean;
    };
}

// Service URLs
export const SERVICE_URLS = {
    API_GATEWAY: 'http://localhost:3000',
    QUOTA_SERVICE: 'http://localhost:3001',
    HOLIDAY_SERVICE: 'http://localhost:3002',
    PRICING_SERVICE: 'http://localhost:3003',
    BOOKING_SERVICE: 'http://localhost:3004'
};

// Medical Services Catalog
export const SERVICES_CATALOG: MedicalService[] = [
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
