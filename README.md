# 🏥 Medical Clinic Booking System

A terminal-based event-driven medical clinic booking system demonstrating the **SAGA Choreography Pattern** with real-time status updates.

## ✨ Features

- **SAGA Pattern**: Choreography-based distributed transaction management
- **Event-Driven Architecture**: In-memory EventEmitter simulating pub/sub
- **Real-time Status Polling**: CLI shows live booking progress
- **Discount Rules**: R1 (12%) and R2 (3%) discounts with quota management
- **Compensation Logic**: Automatic rollback on failures
- **Structured Logging**: JSON logs for observability

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd d:\DevDolphins\clinic-booking-system

# Install backend dependencies
npm install

# Install CLI dependencies
cd cli
npm install
cd ..
```

### 2. Start the Server

```bash
npm start
```

You'll see:
```
═══════════════════════════════════════════════════════════════
  🏥 Medical Clinic Booking System - Local Development Server
═══════════════════════════════════════════════════════════════

  Server running at: http://localhost:3000
```

### 3. Run the CLI (New Terminal)

```bash
cd cli
npm start
```

Follow the interactive prompts to make a booking!

## 📁 Project Structure

```
clinic-booking-system/
├── src/
│   ├── local-server.ts     # Main server with SAGA workflow
│   └── data/
│       └── services.json   # Medical services catalog
├── cli/
│   └── src/
│       ├── index.ts        # CLI entry point
│       ├── api-client.ts   # HTTP client
│       ├── prompts.ts      # User input handling
│       └── display.ts      # Output formatting
├── package.json
├── tsconfig.json
├── LOCAL_DEVELOPMENT.md    # Detailed setup guide
├── TEST_SCENARIOS.md       # Test cases
└── ARCHITECTURE.md         # System design
```

## 🧪 Test Scenarios

### Scenario 1: Successful Booking (Positive)
Run the CLI normally with:
- Female user with today's birthday, OR
- Any user with services > ₹1000

### Scenario 2: Quota Exhausted (Negative)
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"dailyQuotaLimit\": 1}"
```
Run CLI twice - second booking fails.

### Scenario 3: Holiday API Failure (Negative)
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"simulateHolidayApiFailure\": true}"
```
Booking succeeds but without R2 discount.

### Scenario 4: SAGA Compensation (Negative)
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"simulatePricingFailure\": true}"
```
Booking fails and quota is released.

### Reset Config
```bash
curl -X POST http://localhost:3000/reset
```

## 📋 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/services?gender=M\|F` | Get available services |
| POST | `/booking` | Create new booking |
| GET | `/booking/:id` | Get booking status |
| GET | `/quota` | View quota status |
| POST | `/config` | Update test config |
| POST | `/reset` | Reset database |

## 💰 Business Rules

### Discount Rules
- **R1 (12%)**: Female on birthday OR booking > ₹1000 (quota limited)
- **R2 (3%)**: Booking on Indian national holiday

### Quota Management
- Daily limit of 100 R1 discounts (configurable)
- Resets at midnight IST
- Released on booking failure

## 🏗️ Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   CLI       │────▶│   Express   │────▶│  In-Memory  │
│  Client     │     │   Server    │     │   Database  │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
                    ┌──────▼──────┐
                    │ EventEmitter│  (Simulates Pub/Sub)
                    │  Event Bus  │
                    └──────┬──────┘
                           │
     ┌─────────────────────┼─────────────────────┐
     │                     │                     │
┌────▼────┐          ┌─────▼────┐          ┌─────▼────┐
│  Quota  │          │ Holiday  │          │ Pricing  │
│ Service │          │ Service  │          │ Service  │
└─────────┘          └──────────┘          └──────────┘
```

## 📄 License

MIT
