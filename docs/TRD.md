# Technical Requirements Document (TRD)
## SehatKlinik

## 1. System architecture

Aplikasi menggunakan Next.js sebagai web application dan backend-for-frontend. Supabase menyediakan PostgreSQL, Authentication, dan Storage. Integrasi pembayaran dan WhatsApp dipanggil dari server.

```text
Patient / Admin Browser
        |
        v
Next.js App Router
  |-- Public pages
  |-- Patient portal
  |-- Admin dashboard
  |-- Server actions / route handlers
        |
        +---- Supabase Auth
        +---- Supabase PostgreSQL + RLS
        +---- Supabase Storage
        +---- Midtrans Snap API
        +---- WhatsApp provider adapter
        +---- Scheduled job / cron
```

## 2. Technology

- Next.js App Router + TypeScript.
- Tailwind CSS + shadcn/ui.
- Supabase PostgreSQL, Auth, Storage.
- Zod validation.
- Midtrans Snap.
- WhatsApp Cloud API or Fonnte adapter.
- Vercel hosting and cron where suitable.

## 3. Application layers

**Presentation**
- Pages, layouts, components, forms, tables, calendar.
- No secrets or privileged database operations.

**Application / domain**
- Booking service.
- Availability service.
- Payment service.
- Notification service.
- CMS service.
- Permission checks.

**Infrastructure**
- Supabase repositories.
- Midtrans adapter.
- WhatsApp adapter.
- Cron endpoints.
- Webhook handlers.

## 4. Core service contracts

Suggested server-side services:

```ts
getAvailableSlots(input)
createBooking(input, actor)
cancelBooking(bookingId, actor)
rescheduleBooking(bookingId, newSlot, actor)
createPaymentForBooking(bookingId)
handleMidtransWebhook(payload, headers)
sendNotification(event, payload)
processDueReminders(now)
publishPage(pageId, actor)
updateClinicRules(input, actor)
```

Use typed inputs and return explicit success/error results. Never trust a client-provided role or price.

## 5. API / route handlers

Suggested endpoints:
- `POST /api/bookings`
- `GET /api/availability`
- `POST /api/bookings/[id]/cancel`
- `POST /api/bookings/[id]/reschedule`
- `POST /api/payments`
- `POST /api/webhooks/midtrans`
- `POST /api/cron/booking-expiration`
- `POST /api/cron/appointment-reminders`

Protect cron endpoints with `CRON_SECRET`. Protect webhook endpoints with provider signature verification. Do not require browser session for legitimate gateway webhooks, but verify authenticity.

## 6. Booking concurrency

Availability shown in the UI is advisory. The final slot reservation must happen atomically in PostgreSQL.

Recommended approach:
- Implement a PostgreSQL function/RPC to validate schedule and create booking in one transaction.
- Enforce database constraints to prevent overlapping active appointments for a doctor.
- Use a unique booking/slot key if the clinic uses fixed discrete slots.
- Treat expired pending bookings according to a well-defined expiration process.
- Do not rely on a client-side check followed by a separate insert.

If appointments have variable duration, use an appropriate PostgreSQL range/exclusion constraint or a locking strategy. Document the selected strategy in migration comments and tests.

## 7. Payment integration

- Create Snap transaction on server only.
- Calculate amount from trusted database records and current payment rules.
- Store gateway order ID and transaction ID.
- Verify Midtrans notification signature according to current official documentation.
- Validate order ID, amount, currency, and transaction status.
- Make webhook handling idempotent.
- Store each gateway event in `payment_events`.
- Do not allow browser redirect to mark payment as paid.
- Handle out-of-order or repeated webhook notifications safely.

## 8. WhatsApp integration

Define a provider interface, for example:

```ts
interface WhatsAppProvider {
  sendTemplate(input: {
    to: string;
    templateKey: string;
    variables: Record<string, string>;
  }): Promise<{
    providerMessageId?: string;
    status: "accepted" | "failed";
    error?: string;
  }>;
}
```

Provider acceptance is not necessarily proof of delivery. Store provider response and delivery status when callbacks are available.

Use an outbox/queue pattern:
1. Business transaction commits.
2. Notification event is recorded.
3. Worker/cron processes pending messages.
4. Retry transient failures with bounded backoff.
5. Idempotency key prevents duplicate messages.

## 9. Scheduled jobs

Jobs:
- Expire unpaid bookings.
- Send H-1 reminder.
- Send same-day reminder.
- Retry eligible failed notifications.

Jobs must be safe to run repeatedly. Query only due records, claim work atomically, and store processing state.

## 10. Security

- Enable RLS on exposed tables.
- Keep service role key server-only.
- Use server-side role checks for every privileged action.
- Validate ownership for patient records and booking IDs.
- Rate limit login, booking, and public endpoints.
- Sanitize rich text.
- Validate file MIME type, size, and authorization.
- Avoid logging patient-sensitive data.
- Protect webhook and cron endpoints.
- Use secure cookies and current Next.js/Supabase auth guidance.
- Keep audit logs for administrative changes.

## 11. Observability

Log:
- Request correlation ID.
- Booking code (avoid unnecessary PII).
- Payment order ID.
- Webhook event outcome.
- Notification provider result.
- Job execution summary.
- Unexpected errors.

Never log access tokens, full payment secrets, or unnecessary medical information.

## 12. Performance

- Add indexes for booking date/status, doctor/date, patient/date, payment order ID.
- Paginate admin tables.
- Use server-side filtering.
- Optimize images and avoid unnecessary client bundles.
- Cache public CMS content carefully; invalidate after publish.
- Do not cache patient-specific data publicly.

## 13. Environments

Separate development, staging, and production configuration. Start with Midtrans Sandbox. Never reuse production secrets in local development.
