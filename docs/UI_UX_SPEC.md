# UI/UX Specification
## SehatKlinik — Visual Reference & Screen Inventory

## 1. Design direction

Nama visual sementara: **SehatKlinik**.

Karakter:
- Modern healthcare.
- Bersih, terpercaya, ramah, profesional.
- White background dengan emerald/soft mint accent.
- Soft shadow, rounded cards, whitespace cukup.
- Mobile-first dan responsive.
- Hindari tampilan dashboard generik yang terlalu padat.

Suggested palette:
- Primary emerald: `#087F5B`
- Deep green: `#075B46`
- Mint surface: `#EAF7F1`
- Background: `#F7FAF8`
- Text: `#172B3A`
- Muted text: `#667085`
- Border: `#E4ECE8`
- Warning: amber semantic token
- Danger: red semantic token

Warna dapat disesuaikan dengan brand klinik.

## 2. Shared components

- Public header and footer.
- Admin sidebar and topbar.
- Patient portal navigation.
- Status badges.
- Search and filter toolbar.
- Data table with pagination.
- Calendar/date picker.
- Time slot selector.
- Form field and validation message.
- Confirmation dialog.
- Toast/alert.
- Empty, loading, error states.
- Responsive mobile navigation.

## 3. Screen inventory — 17 screens

### 01. Public homepage
- Header: logo, navigation, CTA Booking.
- Hero: headline, supporting copy, doctor/clinic image.
- Featured services.
- Featured doctors.
- Clinic advantages.
- Testimonials (only if real/approved content exists).
- FAQ.
- Contact and footer.

### 02. Services listing
- Page title and introduction.
- Service cards with name, description, duration, price.
- Filter/search if service count requires it.
- CTA to book selected service.

### 03. Doctor detail
- Doctor photo and profile.
- Specialty and credentials as approved by clinic.
- Services handled.
- Practice schedule.
- Booking CTA.

### 04. Booking flow
Stepper:
1. Select service.
2. Select doctor.
3. Select date and time.
4. Patient details.
5. Review and submit.

Display timezone and clear slot availability. Prevent selecting past or unavailable slots.

### 05. Payment page
- Booking summary.
- Amount due.
- Payment type (full/DP/onsite where enabled).
- Midtrans Snap payment action.
- Payment deadline and instructions.
- Clear pending/failed state.

### 06. Payment success
- Success only after verified server payment state.
- Booking code.
- Appointment summary.
- Link to patient booking detail.
- Do not show success based solely on redirect query parameters.

### 07. Patient dashboard
- Welcome panel.
- Upcoming booking.
- Booking history.
- Payment status.
- Profile.
- Quick booking CTA.

### 08. Booking detail
- Booking code.
- Doctor, service, date/time.
- Status timeline.
- Payment summary.
- Reschedule/cancel actions only when allowed.
- QR/check-in code can be a later enhancement.

### 09. Admin dashboard
- Today's appointments.
- Total bookings.
- Pending payments.
- Revenue summary (clearly define recognized vs collected).
- Booking trend.
- Recent booking list.
- Quick actions.

### 10. Booking management
- Table/calendar views.
- Search by code/patient.
- Filter by date, doctor, service, status.
- Booking detail drawer/page.
- Authorized status transitions.

### 11. Rules settings
Tabs:
- Booking Rules.
- Payment Rules.
- Cancellation & Reschedule.
- Notification Rules.
- Clinic Operational Rules.

Use clear labels, helper text, validation, and save confirmation. Show impact of a changed rule where practical.

### 12. WhatsApp template manager
- Event selector.
- Editable message body.
- Available variable list.
- Preview with sample values.
- Test-send action restricted to authorized admin.
- Delivery logs.

### 13. Website CMS
- Page list.
- Draft/published status.
- Editor for title/content/SEO.
- Image upload.
- Preview and publish controls.

### 14. WhatsApp send status
- Provider connection status without revealing secret.
- Test connection.
- Recent send logs.
- Retry failed messages with permission and idempotency safeguards.

### 15. Doctor schedule management
- Doctor selector.
- Weekly schedule editor.
- Breaks if supported.
- Date-specific exceptions.
- Closed/holiday state.
- Conflict warnings.

### 16. Payment history
- Date, booking code, patient, amount, method, status.
- Search and filter.
- Payment detail and gateway reference.
- Refund state clearly separated from manual notes.

### 17. Mobile experience
- Responsive public website.
- Simple bottom navigation for patient portal.
- Booking steps usable on small screens.
- Admin tables convert to cards or horizontally scroll safely.
- No essential action hidden behind hover.

## 4. Interaction principles

- Every visible button must work or be clearly disabled with explanation.
- Destructive actions require confirmation.
- Forms show inline errors.
- Preserve user input when safe after validation failure.
- Show clear pending state for network operations.
- Use accessible labels and keyboard focus.
- Never communicate a payment success before server verification.

## 5. Content guidelines

Use Bahasa Indonesia as default. Keep language concise and reassuring. Use placeholder content only when clearly identified; do not invent medical claims, doctor credentials, clinic licenses, patient testimonials, or treatment outcomes.

## 6. Reference image

Gunakan visual board UI/UX SehatKlinik yang dibuat dalam percakapan sebagai inspirasi komposisi, warna, dan inventaris layar. Jangan menyalin teks kecil yang tidak terbaca dari gambar; ikuti spesifikasi tekstual di dokumen ini.
