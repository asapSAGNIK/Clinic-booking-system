# Architecture Overview

## System Design

This is an **event-driven booking system** implementing the **SAGA Choreography Pattern** for distributed transaction management.

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLI Client                               │
│  (Interactive prompts, real-time polling, result display)       │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTP
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Express API Layer                           │
│  /services  /booking  /booking/:id  /quota  /config  /reset     │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Event Bus (EventEmitter)                      │
│  Simulates Pub/Sub messaging for SAGA choreography              │
└────┬──────────┬──────────┬──────────┬──────────┬───────────────┘
     │          │          │          │          │
     ▼          ▼          ▼          ▼          ▼
┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────────┐
│  Quota  │ │ Holiday │ │ Pricing │ │ Booking │ │ Compensate  │
│ Service │ │ Service │ │ Service │ │ Service │ │   Service   │
└─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                   In-Memory Database (Maps)                      │
│  bookings: Map<id, Booking>    quotas: Map<date, DailyQuota>    │
└─────────────────────────────────────────────────────────────────┘
```

---

## SAGA Choreography Flow

### Successful Booking
```
booking.created → quota.reserved → holiday.checked → pricing.calculated → booking.confirmed
```

### Failed Booking (with Compensation)
```
booking.created → quota.reserved → holiday.checked → pricing.FAILED
                                                          ↓
                                            compensate-quota (releases quota)
                                                          ↓
                                                   booking.failed
```

---

## Event Types

| Event | Publisher | Subscriber | Purpose |
|-------|-----------|------------|---------|
| `booking.created` | API | Quota Service | Start SAGA |
| `quota.reserved` | Quota | Holiday Service | Quota secured |
| `quota.failed` | Quota | Booking Service | Quota exhausted |
| `holiday.checked` | Holiday | Pricing Service | Holiday status |
| `pricing.calculated` | Pricing | Booking Service | Final price ready |
| `booking.confirmed` | Booking | - | Success terminal |
| `booking.failed` | Any | Compensate | Trigger rollback |

---

## Component Responsibilities

### Quota Service
- Checks daily R1 discount quota
- Reserves slot atomically
- Releases slot on compensation

### Holiday Service
- Checks if today is a national holiday
- Handles API failures gracefully
- Never blocks booking on failure

### Pricing Service
- Applies R1 discount (12%) if eligible
- Applies R2 discount (3%) if holiday
- Calculates final price

### Booking Service
- Creates initial booking record
- Generates reference ID on success
- Updates final status

### Compensate Service
- Releases reserved quota on failures
- Ensures system consistency

---

## Data Models

### Booking
```typescript
{
  id: string,
  user: { name, gender, dateOfBirth },
  services: MedicalService[],
  basePrice: number,
  finalPrice: number,
  discountsApplied: { r1: boolean, r2: boolean },
  status: 'PENDING' | 'PROCESSING' | 'CONFIRMED' | 'FAILED',
  referenceId?: string,
  errorMessage?: string
}
```

### DailyQuota
```typescript
{
  date: string,        // YYYY-MM-DD
  count: number,       // Current count
  limit: number,       // Max allowed (default: 100)
  reservations: {}     // Booking IDs with timestamps
}
```

---

## Scalability Notes

While this implementation runs as a single Express server, the architecture is **designed for serverless deployment**:

| Local | Serverless Equivalent |
|-------|----------------------|
| Express routes | Cloud Functions (HTTP trigger) |
| EventEmitter | Pub/Sub topics |
| In-memory Maps | Firestore/DynamoDB |
| Console logs | Cloud Logging |

The SAGA pattern and event-driven design remain identical.
