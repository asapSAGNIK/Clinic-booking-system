import axios, { AxiosInstance } from 'axios';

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

export interface BookingRequest {
    user: User;
    serviceIds: string[];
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
    discountsApplied: {
        r1: boolean;
        r2: boolean;
    };
    discountBreakdown: {
        r1Amount: number;
        r2Amount: number;
    };
    status: BookingStatus;
    errorMessage?: string;
    referenceId?: string;
    quotaConsumed?: boolean;
    isHoliday?: boolean;
    holidayApiError?: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    error?: string;
}

export interface BookingResponse {
    bookingId: string;
    status: BookingStatus;
    message: string;
}

export interface BookingStatusResponse {
    booking: Booking;
    events: any[];
}

export class ApiClient {
    private client: AxiosInstance;

    constructor(baseUrl: string) {
        this.client = axios.create({
            baseURL: baseUrl,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
    }

    async getServices(gender: 'M' | 'F'): Promise<MedicalService[]> {
        const response = await this.client.get<ApiResponse<MedicalService[]>>(
            `/services?gender=${gender}`
        );

        if (!response.data.success) {
            throw new Error(response.data.error || 'Failed to fetch services');
        }

        return response.data.data!;
    }

    async createBooking(request: BookingRequest): Promise<BookingResponse> {
        const response = await this.client.post<ApiResponse<BookingResponse>>(
            '/booking',
            request
        );

        if (!response.data.success) {
            throw new Error(response.data.error || 'Failed to create booking');
        }

        return response.data.data!;
    }

    async getBookingStatus(bookingId: string): Promise<BookingStatusResponse> {
        const response = await this.client.get<ApiResponse<BookingStatusResponse>>(
            `/booking/${bookingId}`
        );

        if (!response.data.success) {
            throw new Error(response.data.error || 'Failed to fetch booking status');
        }

        return response.data.data!;
    }
}
