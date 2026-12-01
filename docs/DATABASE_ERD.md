# Database Design & ERD
## SehatKlinik

This is a logical schema specification. Claude Code must convert it into reviewed SQL migrations and adapt column types/constraints to the selected implementation.

## 1. Main entities

### profiles
- `id` UUID, PK, references `auth.users.id`
- `full_name`
- `phone`
- `role` enum: ADMIN, RECEPTIONIST, DOCTOR, PATIENT
- `is_active`
- `created_at`, `updated_at`

### patients
- `id` UUID, PK
- `profile_id` UUID, nullable unique FK profiles
- `patient_code` unique
- `full_name`
- `phone`
- `email`, nullable
- `date_of_birth`, nullable
- `gender`, nullable if needed
- `created_at`, `updated_at`

Store only information required for clinic operations. Avoid adding diagnosis or medical history fields to the MVP.

### doctors
- `id` UUID, PK
- `profile_id` UUID, nullable unique FK profiles
- `full_name`
- `specialty`
- `license_number`, access restricted
- `bio`
- `photo_path`
- `is_active`
- timestamps

### services
- `id` UUID, PK
- `name`
- `slug` unique
- `description`
- `duration_minutes`
- `price` numeric, nonnegative
- `is_active`
- `sort_order`
- timestamps

### doctor_services
- `doctor_id` FK doctors
- `service_id` FK services
- composite PK `(doctor_id, service_id)`

### doctor_schedules
- `id` UUID, PK
- `doctor_id` FK doctors
- `day_of_week` integer (0–6; document convention)
- `start_time`
- `end_time`
- `slot_interval_minutes`
- `is_active`
- effective date range, optional
- timestamps

### schedule_exceptions
- `id` UUID, PK
- `doctor_id` FK doctors, nullable for clinic-wide exception
- `exception_date`
- `start_time`, nullable
- `end_time`, nullable
- `is_closed`
- `reason`
- created_by
- created_at

### bookings
- `id` UUID, PK
- `booking_code` unique
- `patient_id` FK patients
- `doctor_id` FK doctors
- `service_id` FK services
- `appointment_start` timestamptz
- `appointment_end` timestamptz
- `status` booking enum
- `price_snapshot` numeric
- `notes` short operational note only; do not use as a medical record
- `expires_at`, nullable
- `created_by`
- `created_at`, `updated_at`

### payments
- `id` UUID, PK
- `booking_id` FK bookings
- `gateway`
- `gateway_order_id` unique
- `gateway_transaction_id`, nullable
- `amount` numeric
- `currency`
- `payment_type` (FULL, DEPOSIT, ONSITE)
- `status` payment enum
- `snap_token`, nullable and access restricted
- `paid_at`, nullable
- timestamps

### payment_events
- `id` UUID, PK
- `payment_id` FK payments
- `provider_event_id`, nullable
- `event_type`
- `payload_redacted` JSONB
- `signature_valid`
- `processed_at`
- `processing_result`
- `created_at`

Do not store unnecessary raw webhook data or secrets.

### notification_templates
- `id` UUID, PK
- `key` unique
- `name`
- `channel`
- `body`
- `is_active`
- timestamps

### notification_rules
- `id` UUID, PK
- `event_key`
- `is_enabled`
- `offset_minutes`, nullable
- `template_id` FK notification_templates
- `created_at`, `updated_at`

### notification_logs
- `id` UUID, PK
- `booking_id` FK bookings, nullable
- `patient_id` FK patients, nullable
- `channel`
- `template_key`
- `destination_masked`
- `provider_message_id`
- `idempotency_key` unique
- `status`
- `attempt_count`
- `last_error`, redacted
- `sent_at`, nullable
- timestamps

### site_pages
- `id` UUID, PK
- `slug` unique
- `title`
- `content_json` JSONB or sanitized content format
- `meta_title`
- `meta_description`
- `status` DRAFT/PUBLISHED
- `published_at`
- timestamps

### site_settings
- `key` text PK
- `value_json` JSONB
- `updated_by`
- `updated_at`

Never store provider secrets in public-readable settings. Keep secrets in environment variables or a protected server-side secret store.

### clinic_rules
- `key` text PK
- `value_json` JSONB
- `description`
- `updated_by`
- `updated_at`

Validate rule values with server-side schemas. Do not accept arbitrary executable content.

### audit_logs
- `id` UUID, PK
- `actor_profile_id` FK profiles
- `action`
- `entity_type`
- `entity_id`
- `before_json` JSONB, redacted
- `after_json` JSONB, redacted
- `created_at`

## 2. Relationship overview

```mermaid
erDiagram
  PROFILES ||--o| PATIENTS : maps_to
  PROFILES ||--o| DOCTORS : maps_to
  DOCTORS ||--o{ DOCTOR_SERVICES : offers
  SERVICES ||--o{ DOCTOR_SERVICES : assigned
  DOCTORS ||--o{ DOCTOR_SCHEDULES : has
  DOCTORS ||--o{ SCHEDULE_EXCEPTIONS : has
  PATIENTS ||--o{ BOOKINGS : creates
  DOCTORS ||--o{ BOOKINGS : attends
  SERVICES ||--o{ BOOKINGS : selected
  BOOKINGS ||--o{ PAYMENTS : has
  PAYMENTS ||--o{ PAYMENT_EVENTS : receives
  BOOKINGS ||--o{ NOTIFICATION_LOGS : triggers
  PATIENTS ||--o{ NOTIFICATION_LOGS : receives
  NOTIFICATION_TEMPLATES ||--o{ NOTIFICATION_RULES : used_by
```

## 3. Required indexes and constraints

- Unique `profiles.id`.
- Unique `patients.patient_code`.
- Unique `doctors.profile_id` where not null.
- Unique `services.slug`.
- Unique `bookings.booking_code`.
- Unique `payments.gateway_order_id`.
- Unique `notification_logs.idempotency_key`.
- Index `bookings(doctor_id, appointment_start, status)`.
- Index `bookings(patient_id, appointment_start DESC)`.
- Index `bookings(status, expires_at)`.
- Index `payments(booking_id, status)`.
- Index `payment_events(payment_id, created_at)`.
- Index `notification_logs(status, created_at)`.

Implement database-level prevention of overlapping active appointments for the same doctor. Select and document a correct constraint/locking strategy based on variable appointment duration and PostgreSQL capabilities.

## 4. RLS policy requirements

- Patient can select/update only permitted fields of their own profile and patient record.
- Patient can select only their own bookings and payments.
- Patient cannot update booking status or payment status directly.
- Doctor can read only appointment data assigned to them, according to clinic policy.
- Receptionist receives operational access but no secret/config access unless explicitly granted.
- Admin has full application access.
- Public can read only active services, public doctor profiles, published pages, and public clinic settings.
- No public read access to patient, booking, payment, event, audit, or notification log tables.

RLS must be tested using actual role-scoped sessions. Hiding UI elements is not authorization.
