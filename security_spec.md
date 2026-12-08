# Security Specification — Pearl Smile Dental Clinic

## 1. Data Invariants
1. **Role Isolation**: Users cannot self-assign `role: "admin"` or `role: "doctor"` during profile creation or update; only verified Admins (`ddzek258@gmail.com` or members of `/admins/{uid}`) may assign roles.
2. **PII & Medical Privacy**: `/users/{uid}`, `/appointments/{id}`, `/medicalRecords/{id}`, `/notifications/{id}`, `/waitlist/{id}`, and `/chatThreads/{threadId}` are strictly restricted to the owning patient, assigned doctor (for appointments/medicalRecords/waitlist), or verified Admin. Blanket authenticated reads are forbidden.
3. **Atomic Conflict Prevention**: Creating a `/slotLocks/{lockId}` document requires `existsAfter(/databases/$(database)/documents/appointments/$(incoming().appointmentId))`, ensuring slot locks and appointments commit atomically together. Locks are immutable (no updates).
4. **Verified Review Integrity**: Creating a `/reviews/{reviewId}` document requires that the referenced appointment exists, belongs to `request.auth.uid`, and has `status == 'completed'`.
5. **Terminal State Protection**: Completed or cancelled appointments cannot be modified by patients (except marking `reviewed: true` on a completed visit); only Admins can override terminal states.
6. **Temporal Integrity & Path Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces strict `.size()` bounds, and timestamps require `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Privilege Escalation on Signup**: Patient creates `/users/{uid}` with `role: "admin"`.
2. **Role Mutation on Profile Update**: Patient updates `/users/{uid}` with `{ "role": "doctor", "linkedDoctorId": "dr-omar" }`.
3. **Email Spoofing Admin Bypass**: Unverified token (`email_verified: false`) with `email: "ddzek258@gmail.com"` reads `/medicalRecords`.
4. **Shadow Field Injection**: Patient creates `/appointments/{id}` containing undeclared ghost key `isApprovedByDirector: true`.
5. **Identity Spoofing on Booking**: Patient A creates `/appointments/{id}` with `patientUid: "patientB"`.
6. **Orphaned Slot Lock Poisoning**: Attacker creates `/slotLocks/dr-omar_2026-12-10_960` referencing a non-existent `appointmentId`.
7. **Doctor Record Cross-Tenant Read**: Doctor A attempts `get` on a `/medicalRecords/{id}` assigned to Doctor B.
8. **Uncompleted Visit Review Fraud**: Patient submits `/reviews/{id}` for a `confirmed` (not `completed`) appointment.
9. **Terminal Appointment Tampering**: Patient tries to mutate a `cancelled` appointment back to `confirmed`.
10. **PII Cross-User Scraping**: Patient A attempts `list` on `/appointments` without scoping `where('patientUid', '==', uid)`.
11. **Path ID Poisoning**: Attacker writes `/appointments/../../etc/passwd` or a 500-character ID.
12. **Client Timestamp Spoofing**: Patient creates `/appointments/{id}` with a fabricated `createdAt` instead of `serverTimestamp()`.
