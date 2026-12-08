import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules exists and enforces all Eight Pillars & Dirty Dozen guards', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // Pillar 0: Default deny catch-all
  assert.ok(rules.includes("rules_version = '2';"));
  assert.ok(rules.includes('match /{document=**}'));
  assert.ok(rules.includes('allow read, write: if false;'));

  // Pillar 2 & 3: Path ID regex guard and validation blueprints on every write
  assert.ok(rules.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  assert.ok(rules.includes('function isValidUserProfile(data)'));
  assert.ok(rules.includes('function isValidAppointment(data)'));
  assert.ok(rules.includes('function isValidSlotLock(data)'));
  assert.ok(rules.includes('function isValidMedicalRecord(data)'));

  // Email verification & bootstrapped admin check (Dirty Dozen #3)
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes("request.auth.token.email == 'ddzek258@gmail.com'"));

  // Prevent self-assigned admin/doctor role on signup (Dirty Dozen #1 & #2)
  assert.ok(rules.includes("incoming().role == 'patient'"));
  assert.ok(rules.includes('incoming().role == existing().role'));

  // Pillar 7: Atomic slotLock bound to appointment via existsAfter (Dirty Dozen #6)
  assert.ok(
    rules.includes(
      'existsAfter(/databases/$(database)/documents/appointments/$(incoming().appointmentId))'
    )
  );

  // Verified completed appointment check for reviews (Dirty Dozen #8)
  assert.ok(
    rules.includes(
      "get(/databases/$(database)/documents/appointments/$(incoming().appointmentId)).data.status == 'completed'"
    )
  );

  // Pillar 1: Master Gate on chatThreads subcollection
  assert.ok(
    rules.includes(
      'get(/databases/$(database)/documents/chatThreads/$(threadId)).data.patientUid == request.auth.uid'
    )
  );

  // Pillar 8: No blanket allow list: if isSignedIn();
  assert.equal(/allow\s+(read|list)\s*:\s*if\s+isSignedIn\(\)\s*;/.test(rules), false);

  // Doctor Dashboard: 7 clinical appointment statuses & direct doctor cancellation blocked
  assert.ok(
    rules.includes(
      "incoming().status in ['pending', 'confirmed', 'checked_in', 'in_progress', 'completed', 'no_show']"
    )
  );

  // Appointment-bound medical record creation for doctors
  assert.ok(
    rules.includes(
      'get(/databases/$(database)/documents/appointments/$(incoming().appointmentId)).data.doctorId == incoming().doctorId'
    )
  );

  // Reception requests & strictly immutable auditLogs
  assert.ok(rules.includes('match /receptionRequests/{requestId}'));
  assert.ok(rules.includes('match /auditLogs/{logId}'));
  assert.ok(rules.includes('allow update, delete: if false;'));
});
