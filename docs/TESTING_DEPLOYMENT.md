# Testing, Security & Deployment
## SehatKlinik

## 1. Required environment variables

Contoh `.env.example`:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

MIDTRANS_SERVER_KEY=
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=
MIDTRANS_IS_PRODUCTION=false

WHATSAPP_PROVIDER=fonnte
WHATSAPP_API_URL=
WHATSAPP_API_TOKEN=

CRON_SECRET=
```

Gunakan nama environment variable sesuai SDK dan implementasi aktual. Jangan commit `.env.local`.

## 2. Local setup

1. Install Node.js versi LTS yang kompatibel.
2. Install dependencies.
3. Buat Supabase project.
4. Isi environment variables lokal.
5. Jalankan migrations.
6. Jalankan seed development.
7. Jalankan aplikasi.
8. Buat user admin melalui proses aman.
9. Uji login dan role.

Claude Code harus membuat instruksi command yang sesuai dengan package manager repository aktual.

## 3. Functional test checklist

### Authentication
- [ ] Login valid.
- [ ] Login invalid.
- [ ] Logout.
- [ ] Password reset.
- [ ] Protected route.
- [ ] Role restriction.

### Public website and CMS
- [ ] Homepage loads.
- [ ] Only published pages visible.
- [ ] Service and doctor content correct.
- [ ] CMS draft/publish.
- [ ] Image upload validation.
- [ ] Sanitization test.

### Booking
- [ ] Available slot calculation.
- [ ] Past date blocked.
- [ ] Outside schedule blocked.
- [ ] Holiday/exception respected.
- [ ] Service duration respected.
- [ ] Double booking prevented under concurrency.
- [ ] Booking code unique.
- [ ] Price snapshot correct.
- [ ] Expiration releases slot correctly.
- [ ] Cancel/reschedule follows rules.

### Payment
- [ ] Snap transaction created server-side.
- [ ] Correct amount.
- [ ] Invalid signature rejected.
- [ ] Duplicate webhook idempotent.
- [ ] Pending status handled.
- [ ] Settlement handled.
- [ ] Expired/denied/cancelled handled.
- [ ] Redirect alone does not mark paid.

### WhatsApp
- [ ] Template preview.
- [ ] Variable validation.
- [ ] Provider failure logged.
- [ ] Retry bounded.
- [ ] Duplicate event not resent.
- [ ] Reminder schedule correct.
- [ ] Secret not exposed.

### Admin
- [ ] CRUD permissions.
- [ ] Search/filter/pagination.
- [ ] Rules validation.
- [ ] Audit log.
- [ ] Unauthorized actions rejected.

## 4. Security checklist

- [ ] RLS enabled for exposed tables.
- [ ] RLS tested with real role-scoped sessions.
- [ ] Service role key server-only.
- [ ] Midtrans Server Key server-only.
- [ ] WhatsApp token server-only.
- [ ] Server-side authorization for mutations.
- [ ] IDOR tests for patient/booking/payment IDs.
- [ ] Input validation and output escaping.
- [ ] Rich text sanitization.
- [ ] Rate limiting for public endpoints.
- [ ] Webhook signature verification.
- [ ] Cron secret verification.
- [ ] Upload MIME/size/permission validation.
- [ ] No sensitive patient data in public logs.
- [ ] Audit logs for privileged changes.
- [ ] Privacy policy and retention process reviewed.

## 5. Deployment outline

### Supabase
- Create production project.
- Configure Auth URL and redirect URLs.
- Apply reviewed migrations.
- Configure RLS and Storage policies.
- Create initial admin securely.
- Configure backups and access policies.

### Vercel
- Import Git repository.
- Configure environment variables for production.
- Deploy preview first.
- Verify public URL and auth redirects.
- Configure cron jobs if used by the selected plan/runtime.
- Verify webhook URL is reachable.

### Midtrans
- Start with Sandbox.
- Configure notification/webhook URL.
- Verify signature and event processing.
- Move to production only after merchant activation and full testing.

### WhatsApp
- Configure provider account and token.
- Verify recipient opt-in and template requirements.
- Send test message.
- Verify logs and failure handling.

## 6. Go-live gate

Do not go live until:
- No critical/high security issue remains.
- Booking concurrency test passes.
- Payment webhook verification passes.
- RLS tests pass.
- Backup/recovery expectations are understood.
- Admin accounts use strong authentication.
- Privacy notice and patient consent flow are reviewed.
- Clinic operations approve cancellation, refund, and appointment rules.
- Real payment and WhatsApp provider credentials are tested safely.

## 7. Known limitations

The MVP documentation does not define a complete electronic medical record, diagnosis workflow, prescription, laboratory, pharmacy, BPJS, insurance, or SATUSEHAT integration. Those require separate requirements, legal/privacy review, and clinical workflow validation.
