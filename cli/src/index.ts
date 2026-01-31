import dotenv from 'dotenv';
import { ApiClient } from './api-client';
import { promptUserInfo, promptServiceSelection, confirmSubmission } from './prompts';
import { displayBookingProgress, displayBookingResult, displayError } from './display';

// Load environment variables
dotenv.config({ path: '../.env' });

// Default to local server
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

async function main() {
    try {
        const apiClient = new ApiClient(API_BASE_URL);

        // Step 1: Get user information
        const user = await promptUserInfo();

        // Step 2: Fetch and display available services
        console.log('\n⏳ Fetching available services...\n');
        const services = await apiClient.getServices(user.gender);

        // Step 3: Select services
        const selectedServiceIds = await promptServiceSelection(services);

        // Calculate base price
        const selectedServices = services.filter(s => selectedServiceIds.includes(s.id));
        const basePrice = selectedServices.reduce((sum, s) => sum + s.basePrice, 0);

        // Step 4: Confirm submission
        const confirmed = await confirmSubmission(services, selectedServiceIds, basePrice);

        if (!confirmed) {
            console.log('\n❌ Booking cancelled.\n');
            return;
        }

        // Step 5: Submit booking
        console.log('\n📤 Submitting booking request...\n');
        const bookingResponse = await apiClient.createBooking({
            user,
            serviceIds: selectedServiceIds
        });

        console.log(`✓ Booking ID: ${bookingResponse.bookingId}\n`);

        // Step 6: Poll for status updates
        const finalBooking = await displayBookingProgress(
            bookingResponse.bookingId,
            () => apiClient.getBookingStatus(bookingResponse.bookingId)
        );

        // Step 7: Display final result
        displayBookingResult(finalBooking);

    } catch (error: any) {
        displayError('An error occurred while processing your booking', error);
        process.exit(1);
    }
}

// Run the CLI
main();
