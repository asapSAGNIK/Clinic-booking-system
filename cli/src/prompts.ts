import inquirer from 'inquirer';
import { User, MedicalService } from './api-client';

/**
 * Prompt for user information
 */
export async function promptUserInfo(): Promise<User> {
    console.log('\n🏥 Welcome to Medical Clinic Booking System\n');

    const answers = await inquirer.prompt([
        {
            type: 'input',
            name: 'name',
            message: 'Enter your full name:',
            validate: (input: string) => {
                if (input.trim().length < 2) {
                    return 'Please enter a valid name (at least 2 characters)';
                }
                return true;
            }
        },
        {
            type: 'list',
            name: 'gender',
            message: 'Select your gender:',
            choices: [
                { name: 'Male', value: 'M' },
                { name: 'Female', value: 'F' }
            ]
        },
        {
            type: 'input',
            name: 'dateOfBirth',
            message: 'Enter your date of birth (YYYY-MM-DD):',
            validate: (input: string) => {
                const regex = /^\d{4}-\d{2}-\d{2}$/;
                if (!regex.test(input)) {
                    return 'Please enter date in YYYY-MM-DD format';
                }

                const date = new Date(input);
                if (isNaN(date.getTime())) {
                    return 'Please enter a valid date';
                }

                const today = new Date();
                if (date > today) {
                    return 'Date of birth cannot be in the future';
                }

                return true;
            }
        }
    ]);

    return {
        name: answers.name.trim(),
        gender: answers.gender,
        dateOfBirth: answers.dateOfBirth
    };
}

/**
 * Prompt for service selection
 */
export async function promptServiceSelection(services: MedicalService[]): Promise<string[]> {
    console.log('\n📋 Available Medical Services:\n');

    const choices = services.map(service => ({
        name: `${service.name} - ₹${service.basePrice} (${service.description})`,
        value: service.id,
        short: service.name
    }));

    const answers = await inquirer.prompt([
        {
            type: 'checkbox',
            name: 'services',
            message: 'Select the services you want to book (use space to select):',
            choices,
            validate: (input: string[]) => {
                if (input.length === 0) {
                    return 'Please select at least one service';
                }
                return true;
            }
        }
    ]);

    return answers.services;
}

/**
 * Confirm booking submission
 */
export async function confirmSubmission(
    services: MedicalService[],
    selectedIds: string[],
    basePrice: number
): Promise<boolean> {
    const selectedServices = services.filter(s => selectedIds.includes(s.id));

    console.log('\n📝 Booking Summary:');
    console.log('─'.repeat(50));
    selectedServices.forEach(service => {
        console.log(`  • ${service.name} - ₹${service.basePrice}`);
    });
    console.log('─'.repeat(50));
    console.log(`  Total Base Price: ₹${basePrice}\n`);

    const answers = await inquirer.prompt([
        {
            type: 'confirm',
            name: 'confirm',
            message: 'Do you want to submit this booking request?',
            default: true
        }
    ]);

    return answers.confirm;
}
