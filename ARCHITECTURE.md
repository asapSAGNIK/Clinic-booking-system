# Architecture Overview

## Microservices Design

This system implements **5 independent microservices** communicating via HTTP, following the **SAGA Choreography Pattern**.

```
                                    ┌─────────────────┐
                                    │      CLI        │
                                    └────────┬────────┘
                                             │
                                    ┌────────▼────────┐
                                    │  API Gateway    │
                                    │   (port 3000)   │
                                    └────────┬────────┘
                                             │
           ┌─────────────────────────────────┼─────────────────────────────────┐
           │                                 │                                 │
           ▼                                 ▼                                 ▼
   ┌───────────────┐                ┌───────────────┐                ┌───────────────┐
   │ Quota Service │                │Holiday Service│                │Pricing Service│
   │  (port 3001)  │                │  (port 3002)  │                │  (port 3003)  │
   └───────────────┘                └───────────────┘                └───────────────┘
           │                                                                   │
           └───────────────────────────────────────────────────────────────────┘
                                             │
                                    ┌────────▼────────┐
                                    │Booking Service  │
                                    │   (port 3004)   │
                                    └─────────────────┘
```

---

## Service Responsibilities

### API Gateway (Port 3000)
- **Entry point** for all client requests
- **Orchestrates SAGA workflow** by calling services sequentially
- Triggers **compensation** on failures
- Exposes REST API for CLI

### Quota Service (Port 3001)
- Checks if booking qualifies for R1 discount
- **Reserves quota slot** atomically
- **Releases quota** during compensation
- Tracks daily quota count

### Holiday Service (Port 3002)
- Checks if today is a national holiday
- Simulates third-party API (Calendarific)
- Handles **API failures gracefully**
- Never blocks booking on failure

### Pricing Service (Port 3003)
- Calculates **R1 discount (12%)** if eligible
- Calculates **R2 discount (3%)** if holiday
- Computes final price

### Booking Service (Port 3004)
- Generates **reference ID** on success
- Updates booking to **CONFIRMED**
- Marks booking as **FAILED** on errors

---

## SAGA Choreography Pattern

### What is SAGA?

SAGA is a pattern for managing distributed transactions without locks. Each step:
1. Performs its action
2. If it fails, triggers **compensation** to undo previous steps

### Our SAGA Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        SUCCESS PATH                              │
├─────────────────────────────────────────────────────────────────┤
│  API Gateway                                                     │
│      │                                                           │
│      ├──► Quota Service ──► Reserve quota                        │
│      │                                                           │
│      ├──► Holiday Service ──► Check holiday                      │
│      │                                                           │
│      ├──► Pricing Service ──► Calculate discounts                │
│      │                                                           │
│      └──► Booking Service ──► Generate reference ID              │
│                                                                  │
│  Result: CONFIRMED                                               │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                        FAILURE PATH                              │
├─────────────────────────────────────────────────────────────────┤
│  API Gateway                                                     │
│      │                                                           │
│      ├──► Quota Service ──► Reserve quota (count: 0 → 1)        │
│      │                                                           │
│      ├──► Holiday Service ──► OK                                 │
│      │                                                           │
│      ├──► Pricing Service ──► FAILS!                             │
│      │                                                           │
│      ├──► Quota Service /compensate ──► Release quota (1 → 0)   │
│      │                                                           │
│      └──► Booking Service /fail ──► Mark as FAILED              │
│                                                                  │
│  Result: FAILED (with rollback)                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### Shared Database

All services read/write to a **shared JSON file** (`data/database.json`):

```json
{
  "bookings": { ... },
  "quotas": { ... },
  "config": {
    "dailyQuotaLimit": 100,
    "simulateHolidayApiFailure": false,
    "simulatePricingFailure": false,
    "isHoliday": false
  }
}
```

This simulates a shared database (like Firestore) in a local environment.

---

## Communication Protocol

Services communicate via **synchronous HTTP**:

| From | To | Method | Endpoint |
|------|----|--------|----------|
| API Gateway | Quota Service | POST | `/check-quota` |
| API Gateway | Quota Service | POST | `/compensate` |
| API Gateway | Holiday Service | POST | `/check-holiday` |
| API Gateway | Pricing Service | POST | `/calculate-price` |
| API Gateway | Booking Service | POST | `/finalize` |
| API Gateway | Booking Service | POST | `/fail` |

---

## Scalability Considerations

Each service is **stateless** and can be:
- Deployed independently
- Scaled horizontally
- Replaced without affecting others

In production:
- HTTP → Cloud Pub/Sub or Kafka
- JSON file → Firestore or PostgreSQL
- Express servers → Cloud Functions or Kubernetes pods
