import ora from 'ora';
import chalk from 'chalk';
import Table from 'cli-table3';
import { Booking, BookingStatus, MedicalService } from './api-client';

/**
 * Get status display info
 */
function getStatusInfo(status: BookingStatus): { icon: string; color: Function; message: string } {
    switch (status) {
        case BookingStatus.PENDING:
            return { icon: '📤', color: chalk.gray, message: 'Booking request submitted' };
        case BookingStatus.QUOTA_RESERVED:
            return { icon: '✓', color: chalk.cyan, message: 'Quota checked and reserved' };
        case BookingStatus.HOLIDAY_CHECKED:
            return { icon: '✓', color: chalk.cyan, message: 'Holiday verification complete' };
        case BookingStatus.PRICING_DONE:
            return { icon: '✓', color: chalk.cyan, message: 'Price calculated with discounts' };
        case BookingStatus.CONFIRMED:
            return { icon: '✅', color: chalk.green, message: 'Booking confirmed!' };
        case BookingStatus.FAILED:
            return { icon: '❌', color: chalk.red, message: 'Booking failed' };
        default:
            return { icon: '🔄', color: chalk.gray, message: 'Processing...' };
    }
}

/**
 * Display booking status with real-time updates showing all intermediate states
 */
export async function displayBookingProgress(
    bookingId: string,
    pollFn: () => Promise<{ booking: Booking; events: any[] }>
): Promise<Booking> {
    console.log(chalk.cyan('\n📡 Real-time Status Updates:'));
    console.log(chalk.gray('─'.repeat(50)));

    let lastStatus: BookingStatus | null = null;
    let booking: Booking | null = null;
    const displayedStatuses: BookingStatus[] = [];

    // Poll every 500ms for faster updates
    const pollInterval = 500;
    const maxAttempts = 120; // 60 seconds total
    let attempts = 0;

    while (attempts < maxAttempts) {
        try {
            const response = await pollFn();
            booking = response.booking;

            // Display new status if changed
            if (booking.status !== lastStatus) {
                lastStatus = booking.status;

                // Show the status update
                const info = getStatusInfo(booking.status);
                const timestamp = new Date().toLocaleTimeString();

                console.log(
                    chalk.gray(`  [${timestamp}] `) +
                    info.color(`${info.icon} [${booking.status}] ${info.message}`)
                );

                displayedStatuses.push(booking.status);

                // Terminal states - stop polling
                if (booking.status === BookingStatus.CONFIRMED || booking.status === BookingStatus.FAILED) {
                    break;
                }
            }

            await new Promise(resolve => setTimeout(resolve, pollInterval));
            attempts++;

        } catch (error: any) {
            console.log(chalk.red(`  ❌ Error: ${error.message}`));
            throw error;
        }
    }

    if (attempts >= maxAttempts) {
        console.log(chalk.yellow('  ⚠ Booking is taking longer than expected.'));
    }

    console.log(chalk.gray('─'.repeat(50)));

    return booking!;
}

/**
 * Display final booking result
 */
export function displayBookingResult(booking: Booking): void {
    console.log('\n' + '='.repeat(60));

    if (booking.status === BookingStatus.CONFIRMED) {
        console.log(chalk.green.bold('  🎉 BOOKING CONFIRMED'));
        console.log('='.repeat(60));

        console.log(chalk.cyan('\n📋 Booking Details:'));
        console.log(`  Reference ID: ${chalk.bold(booking.referenceId)}`);
        console.log(`  Patient Name: ${booking.user.name}`);
        console.log(`  Date: ${new Date(booking.createdAt).toLocaleString()}`);

        console.log(chalk.cyan('\n💰 Pricing Breakdown:'));
        console.log(`  Base Price: ₹${booking.basePrice.toFixed(2)}`);

        if (booking.discountsApplied.r1) {
            console.log(chalk.green(`  R1 Discount (12%): -₹${booking.discountBreakdown.r1Amount.toFixed(2)}`));
        }

        if (booking.discountsApplied.r2) {
            console.log(chalk.green(`  R2 Holiday Discount (3%): -₹${booking.discountBreakdown.r2Amount.toFixed(2)}`));
        }

        console.log(chalk.bold(`  Final Price: ₹${booking.finalPrice.toFixed(2)}`));

        console.log(chalk.cyan('\n🏥 Services Booked:'));
        booking.services.forEach(service => {
            console.log(`  • ${service.name} - ₹${service.basePrice}`);
        });

    } else if (booking.status === BookingStatus.FAILED) {
        console.log(chalk.red.bold('  ❌ BOOKING FAILED'));
        console.log('='.repeat(60));
        console.log(chalk.red(`\n  Reason: ${booking.errorMessage}`));

        // Show compensation message if quota was reserved
        if (booking.quotaConsumed === false && booking.errorMessage?.includes('System error')) {
            console.log(chalk.yellow('\n  ⚠ Compensation: Quota reservation was rolled back.'));
        }
    }

    console.log('\n' + '='.repeat(60) + '\n');
}

/**
 * Display services in a table
 */
export function displayServicesTable(services: MedicalService[]): void {
    const table = new Table({
        head: [
            chalk.cyan('ID'),
            chalk.cyan('Service Name'),
            chalk.cyan('Price (₹)'),
            chalk.cyan('Description')
        ],
        colWidths: [10, 30, 12, 40]
    });

    services.forEach(service => {
        table.push([
            service.id,
            service.name,
            `₹${service.basePrice}`,
            service.description
        ]);
    });

    console.log(table.toString());
}

/**
 * Display error message
 */
export function displayError(message: string, error?: any): void {
    console.log('\n' + chalk.red.bold('❌ Error:'));
    console.log(chalk.red(`  ${message}`));

    if (error && error.response) {
        console.log(chalk.gray(`  Details: ${error.response.data?.error || error.message}`));
    } else if (error) {
        console.log(chalk.gray(`  Details: ${error.message}`));
    }

    console.log('');
}
