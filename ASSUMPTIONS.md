# Assumptions

This document lists all assumptions made during the implementation.

---

## Business Logic Assumptions

1. **R1 Discount Eligibility**: The 12% discount applies if EITHER condition is met:
   - User is female AND today is their birthday, OR
   - Base price sum > ₹1000

2. **R2 Holiday Discount**: The 3% holiday discount is independent of R1 and can stack.

3. **Discount Calculation**: Discounts are calculated on the base price, not compounded:
   - R1: `basePrice * 0.12`
   - R2: `basePrice * 0.03`

4. **Quota Consumption**: Quota is only consumed for bookings that qualify for R1 discount.

5. **Birthday Check**: Birthday comparison uses date and month only, ignoring year.

6. **Timezone**: All date calculations use IST (UTC+5:30).

7. **Quota Reset**: Daily quota resets at midnight IST.

---

## Technical Assumptions

8. **Holiday API**: Simulated via configuration flag instead of calling external API. Assignment explicitly allows this approach.

9. **Database**: In-memory storage (Maps) used for simplicity. Data is lost on server restart.

10. **Concurrency**: Single-server design. For production, atomic transactions would be needed.

11. **Real-time Updates**: Implemented via polling (every 2 seconds) as clarified in assignment.

12. **Error Handling**: All errors return structured JSON with success flag and error message.

---

## Service Assumptions

13. **Service Catalog**: 15 medical services pre-defined with prices ranging from ₹350 to ₹1200.

14. **Gender-Specific Services**: Some services are restricted by gender (e.g., Mammography for females only).

15. **Service Selection**: Users must select at least one service to proceed.

---

## SAGA Pattern Assumptions

16. **Compensation Trigger**: Compensation is triggered only when quota was previously reserved.

17. **Idempotency**: Events are processed once; no duplicate handling implemented.

18. **Event Ordering**: Events are processed in order within the same booking flow.

19. **Graceful Degradation**: Holiday API failure does NOT block the booking; R2 discount is simply not applied.

---

## Deployment Assumptions

20. **Local Development**: System runs entirely locally without cloud dependencies.

21. **No Authentication**: No user authentication implemented; this is a demo system.

22. **Logging**: Structured JSON logs to console for observability.

---

## Configuration Defaults

| Config | Default Value | Purpose |
|--------|---------------|---------|
| `dailyQuotaLimit` | 100 | Max R1 discounts per day |
| `PORT` | 3000 | Server port |
| `isHoliday` | false | Simulate holiday |
| `simulateHolidayApiFailure` | false | Test API failure |
| `simulatePricingFailure` | false | Test compensation |
