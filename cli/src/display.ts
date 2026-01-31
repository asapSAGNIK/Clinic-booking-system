import ora from 'ora';
import chalk from 'chalk';
import Table from 'cli-table3';
import { Booking, BookingStatus, MedicalService } from './api-client';

/**
 * Display booking status with real-time updates
 */
export async function displayBookingProgress(
    bookingId: string,
    pollFn: () => Promise<{ booking: Booking; events: any[] }>
): Promise<Booking> {
    const spinner = ora({
        text: 'Submitting booking request...',
        color: 'cyan'
    }).start();

    let lastStatus = BookingStatus.PENDING;
    let booking: Booking | null = null;

    // Poll every 2 seconds
    const pollInterval = 2000;
    const maxAttempts = 30; // 60 seconds total
    let attempts = 0;

    while (attempts < maxAttempts) {
        try {
            const response = await pollFn();
            booking = response.booking;

            // Update spinner based on status
            if (booking.status !== lastStatus) {
                lastStatus = booking.status;

                switch (booking.status) {
                    case BookingStatus.PENDING:
                        spinner.text = 'Booking request received...';
                        break;
                    case BookingStatus.PROCESSING:
                        spinner.text = 'Processing booking (checking quotas, calculating discounts)...';
                        break;
                    case BookingStatus.CONFIRMED:
                        spinner.succeed(chalk.green('✓ Booking confirmed!'));
                        return booking;
                    case BookingStatus.FAILED:
                        spinner.fail(chalk.red('✗ Booking failed'));
                        return booking;
                }
            }

            // Continue polling if not terminal status
            if (booking.status === BookingStatus.CONFIRMED || booking.status === BookingStatus.FAILED) {
                break;
            }

            await new Promise(resolve => setTimeout(resolve, pollInterval));
            attempts++;

        } catch (error: any) {
            spinner.fail(chalk.red(`Error: ${error.message}`));
            throw error;
        }
    }

    if (attempts >= maxAttempts) {
        spinner.warn(chalk.yellow('Booking is taking longer than expected. Please check status later.'));
    }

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
