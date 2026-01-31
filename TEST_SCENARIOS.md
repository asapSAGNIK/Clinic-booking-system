# Test Scenarios

This document outlines 4 test scenarios (1 positive, 3 negative) for the Medical Clinic Booking System.

---

## Scenario 1: Successful Booking with R1 Discount (Positive)

### Description
A female user booking on her birthday receives the 12% R1 discount.

### Test Data
```
Name: Priya Sharma
Gender: Female (F)
Date of Birth: [Use today's date, e.g., 1990-01-30]
Services: General Health Checkup (₹800) + Blood Test (₹500)
```

### Expected Behavior
1. Quota check passes (quota reserved)
2. Holiday check completes (may or may not be holiday)
3. R1 discount (12%) applied due to birthday
4. Booking confirmed with reference ID

### Expected Output
```
Base Price: ₹1,300
R1 Discount (12%): -₹156
Final Price: ₹1,144 (or less if R2 applies)
Status: CONFIRMED
Reference ID: BK-XXXXX-XXXX
```

### Verification
Watch server logs for:
- `quota-service: Quota reserved successfully`
- `pricing-service: R1 discount applied`
- `booking-service: Booking confirmed`

---

## Scenario 2: Quota Exhausted (Negative)

### Description
When daily R1 discount quota is exhausted, booking fails.

### Setup
```bash
# Set quota limit to 1
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"dailyQuotaLimit\": 1}"
```

### Test Steps
1. Complete first booking (should succeed)
2. Attempt second booking immediately

### Expected Behavior (Second Booking)
1. Quota check fails
2. Booking marked as FAILED
3. No compensation needed (quota wasn't reserved)

### Expected Output
```
Status: FAILED
Error: Daily discount quota reached. Please try again tomorrow.
```

### Verification
Check quota status:
```bash
curl http://localhost:3000/quota
```
```

### Reset
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"dailyQuotaLimit\": 100}"
```

---

## Scenario 3: Holiday API Failure (Negative - Graceful Degradation)

### Description
When the holiday API fails, booking continues but without R2 discount.

### Setup
```bash
# Enable holiday API failure simulation
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"simulateHolidayApiFailure\": true}"
```

### Test Data
Any valid user with services

### Expected Behavior
1. Quota check passes (if user qualifies for R1)
2. Holiday check fails gracefully
3. R2 discount NOT applied (API failure)
4. Booking still CONFIRMED

### Expected Output
```
Status: CONFIRMED
R1 Applied: true/false (depending on user)
R2 Applied: false
```

### Verification
Watch server logs for:
- `holiday-service: Holiday API call failed (simulated)`
- `booking-service: Booking confirmed` (despite API failure)

### Reset
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"simulateHolidayApiFailure\": false}"
```

---

## Scenario 4: SAGA Compensation (Negative)

### Description
When pricing fails after quota is reserved, compensation releases the quota.

### Setup
```bash
# Enable pricing failure simulation
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"simulatePricingFailure\": true}"
```

### Test Data
Female user with birthday (qualifies for R1 quota reservation)

### Expected Behavior
1. Quota check passes, quota reserved
2. Holiday check passes
3. Pricing calculation fails
4. **Compensation triggered**: Quota released
5. Booking marked as FAILED

### Expected Output
```
Status: FAILED
Error: System error while processing booking
```

### Verification
Watch server logs for:
```
pricing-service: Pricing calculation failed (simulated)
compensate-quota: Releasing reserved quota
compensate-quota: Quota released successfully
```

Check quota was released:
```bash
curl http://localhost:3000/quota
# count should be 0 after reset
```

### Reset
```bash
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"simulatePricingFailure\": false}"
curl -X POST http://localhost:3000/reset
```

---

## Quick Test Commands

```bash
# Reset everything
curl -X POST http://localhost:3000/reset

# View current quota
curl http://localhost:3000/quota

# View config
curl http://localhost:3000/health

# Set holiday mode
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"isHoliday\": true}"
```
