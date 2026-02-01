# Medical Clinic Booking System

A distributed, event-driven booking system implementing the **SAGA Choreography Pattern** with 5 independent microservices.

## 🏗️ Architecture

```
┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│    Quota     │   │   Holiday    │   │   Pricing    │   │   Booking    │
│   Service    │   │   Service    │   │   Service    │   │   Service    │
│  port 3001   │   │  port 3002   │   │  port 3003   │   │  port 3004   │
└──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘
       ↑                  ↑                  ↑                  ↑
       └──────────────────┴──────────────────┴──────────────────┘
                                   ↑
                          ┌────────────────┐
                          │  API Gateway   │
                          │   port 3000    │
                          └────────────────┘
                                   ↑
                          ┌────────────────┐
                          │      CLI       │
                          └────────────────┘
```

Each service runs as an **independent process** communicating via HTTP.

## 📁 Project Structure

```
clinic-booking-system/
├── services/
│   ├── api-gateway/       # Port 3000 - Main entry point
│   ├── quota-service/     # Port 3001 - R1 quota management
│   ├── holiday-service/   # Port 3002 - Holiday checker
│   ├── pricing-service/   # Port 3003 - Discount calculation
│   ├── booking-service/   # Port 3004 - Finalization
│   └── shared/            # Shared types, database, utils
├── cli/                   # Interactive CLI client
├── data/                  # Shared JSON database
├── install-all.bat        # Install all dependencies
├── start-all.bat          # Start all services
└── README.md
```

## 🚀 Quick Start

### 1. Install Dependencies
```bash
install-all.bat
```

### 2. Start All Services
```bash
start-all.bat
```
This opens 5 terminal windows, one for each service.

### 3. Run the CLI (in a new terminal)
```bash
cd cli
npm start
```

## 📋 Services Overview

| Service | Port | Responsibility |
|---------|------|----------------|
| **API Gateway** | 3000 | Entry point, SAGA orchestration |
| **Quota Service** | 3001 | R1 discount quota management |
| **Holiday Service** | 3002 | National holiday checking |
| **Pricing Service** | 3003 | Discount calculation (R1, R2) |
| **Booking Service** | 3004 | Booking finalization |

## 💼 Business Rules

### R1 Discount (12%)
Applies if:
- User is female AND today is their birthday, OR
- Base price sum > ₹1000

### R2 Discount (3%)
Applies if:
- Today is a national holiday
- Holiday API didn't fail

### R3 Daily Quota
- Maximum 100 R1 discounts per day (configurable)
- Resets at midnight IST

## 🧪 Test Scenarios

### Scenario 1: Successful Booking
- Select services totaling > ₹1000
- All services process successfully
- Booking confirmed with reference ID

### Scenario 2: Quota Exhausted
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"dailyQuotaLimit\": 1}"
```
Make 2 bookings - second one fails.

### Scenario 3: Holiday API Failure
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"simulateHolidayApiFailure\": true}"
```
Booking succeeds but R2 discount not applied.

### Scenario 4: SAGA Compensation
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"simulatePricingFailure\": true}"
```
Quota is reserved, pricing fails, compensation releases quota.

### Reset Between Tests
```bash
curl -X POST http://localhost:3000/reset
```

## 🔌 API Endpoints (Port 3000)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/services?gender=M\|F` | List available services |
| POST | `/booking` | Create new booking |
| GET | `/booking/:id` | Get booking status |
| GET | `/quota` | View quota status |
| POST | `/config` | Update test config |
| POST | `/reset` | Reset database |

## 📊 SAGA Flow

```
1. booking.created → Quota Service
2. quota.reserved  → Holiday Service
3. holiday.checked → Pricing Service
4. pricing.done    → Booking Service
5. booking.confirmed ✓

On Failure:
- Compensation triggered
- Quota released
- Booking marked as FAILED
```

## 🔧 Configuration

Set via `/config` endpoint:

| Config | Default | Description |
|--------|---------|-------------|
| `dailyQuotaLimit` | 100 | Max R1 discounts per day |
| `isHoliday` | false | Simulate holiday |
| `simulateHolidayApiFailure` | false | Test API failure |
| `simulatePricingFailure` | false | Test compensation |

## 📝 Logs

Each service logs in JSON format:
```json
{
  "timestamp": "2024-01-31T12:00:00.000Z",
  "service": "quota-service",
  "message": "Quota reserved successfully",
  "newCount": 1
}
```

## 🛠️ Development

Start individual service:
```bash
cd services/api-gateway
npm start
```

Check service health:
```bash
curl http://localhost:3000/health
curl http://localhost:3001/health
curl http://localhost:3002/health
curl http://localhost:3003/health
curl http://localhost:3004/health
```
