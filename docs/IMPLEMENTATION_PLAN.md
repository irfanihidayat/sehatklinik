# Implementation Plan
## Target: MVP dalam satu hari kerja

## 1. Delivery target

Target agresif: menghasilkan MVP/demo yang dapat menjalankan alur utama end-to-end. Ini bukan komitmen bahwa seluruh sistem production klinik dapat disertifikasi atau go-live dalam satu hari.

## 2. Suggested timebox

| Waktu | Fase | Hasil |
|---|---|---|
| 08:00–09:00 | Setup & architecture | App skeleton, design system, docs |
| 09:00–10:00 | Database & auth | Migration, RLS, role guards |
| 10:00–11:30 | Public website & CMS | Public pages, CRUD CMS |
| 11:30–13:00 | Booking engine | Availability and atomic booking |
| 13:00–14:00 | Payment | Midtrans Sandbox + webhook |
| 14:00–15:00 | WhatsApp | Provider adapter + templates + logs |
| 15:00–16:00 | Admin | CRUD, dashboard, rules |
| 16:00–17:00 | QA & deploy | E2E smoke test, build, deployment |

## 3. Dependency gates

Do not start payment integration before:
- Booking model exists.
- Price snapshot is implemented.
- Booking creation is server-validated.

Do not start reminders before:
- Booking timezone is consistent.
- Notification outbox/logging exists.
- Cron endpoint is protected.

Do not call production-ready before:
- RLS tests pass.
- Webhook signature verification passes.
- Double booking concurrency test passes.
- Secrets are configured securely.
- End-to-end smoke tests pass.

## 4. MVP priority

### P0 — Required
- Authentication and role access.
- Public service and doctor pages.
- Admin doctor/service/schedule management.
- Booking and concurrency protection.
- Payment Sandbox and webhook.
- WhatsApp provider adapter and logs.
- CMS and rules CRUD.
- Responsive UI.
- Basic audit logs.

### P1 — If time allows
- Patient booking history.
- Reschedule and cancellation self-service.
- Reminder scheduling.
- Dashboard charts.
- Rich text editor and image management.
- Export CSV.

### P2 — Later
- Multi-branch operations.
- E-medical records.
- BPJS/insurance.
- Pharmacy/inventory.
- Advanced analytics.
- Native mobile app.

## 5. Daily execution rules

- Use one Claude Code session for one phase at a time.
- Commit working milestones to Git.
- Keep migrations small and reviewed.
- Run typecheck and lint after each major module.
- Run full build at least after integration phases.
- Do not spend the day polishing non-critical animation.
- Use Sandbox and test provider credentials only.
- Record blockers immediately rather than simulating integration success.

## 6. Final deliverables

- Working Next.js application.
- Supabase migrations and seed.
- `.env.example`.
- Admin setup instructions.
- Payment and WhatsApp integration notes.
- Test report.
- Deployment guide.
- Known limitations list.
