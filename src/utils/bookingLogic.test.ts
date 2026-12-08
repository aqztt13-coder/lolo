import test from 'node:test';
import assert from 'node:assert/strict';
import { DOCTORS, TIME_SLOTS } from '../data/clinicData';
import {
  createClinicAutoReply,
  createInitialSeedAppointments,
  filterDoctors,
  generateBookingReference,
  generateUpcomingDays,
  getBookedSlotsForDoctorAndDate,
  getNearestUpcomingAppointment,
  validateBookingInput,
} from './bookingLogic';

test('generateUpcomingDays produces 7 consecutive days starting with today', () => {
  const base = new Date(2026, 11, 8); // Dec 8, 2026
  const days = generateUpcomingDays(base, 7);

  assert.equal(days.length, 7);
  assert.equal(days[0].dateISO, '2026-12-08');
  assert.equal(days[0].isToday, true);
  assert.equal(days[1].dateISO, '2026-12-09');
  assert.equal(days[1].isToday, false);
  assert.equal(days[6].dateISO, '2026-12-14');
});

test('filterDoctors filters accurately by service category and normalized Arabic search', () => {
  const orthoOnly = filterDoctors(DOCTORS, 'تقويم الأسنان', '');
  assert.equal(orthoOnly.length, 1);
  assert.equal(orthoOnly[0].id, 'dr-omar');

  const fillings = filterDoctors(DOCTORS, 'الحشوات التجميلية', '');
  assert.equal(fillings.length, 2);

  // Normalized Arabic search (تاء مربوطة -> هاء, همزة -> ألف)
  const saraSearch = filterDoctors(DOCTORS, 'الكل', 'ساره');
  assert.equal(saraSearch.length, 1);
  assert.equal(saraSearch[0].id, 'dr-sara');

  const implantSearch = filterDoctors(DOCTORS, 'الكل', 'زراعه');
  assert.equal(implantSearch.length, 1);
  assert.equal(implantSearch[0].id, 'dr-zainab');
});

test('getBookedSlotsForDoctorAndDate merges clinic busy slots and confirmed user bookings while honoring reschedule exclusions', () => {
  const dateISO = '2026-12-10';
  const baseBusy = getBookedSlotsForDoctorAndDate('dr-sara', dateISO, []);
  assert.ok(baseBusy.length >= 1 && baseBusy.length <= 2);

  const freeSlot = TIME_SLOTS.find((slot) => !baseBusy.includes(slot))!;
  assert.ok(freeSlot);

  const userBooking = {
    id: 'appt-test-1',
    referenceNumber: 'لؤلؤة-1234',
    doctorId: 'dr-sara',
    doctorName: 'د. سارة المنصور',
    doctorSpecialty: 'أخصائية الحشوات التجميلية وتبييض الأسنان',
    doctorAvatar: '',
    service: 'الحشوات التجميلية' as const,
    dateISO,
    dateLabel: 'الخميس، 10 ديسمبر',
    timeSlot: freeSlot,
    notes: '',
    status: 'confirmed' as const,
    createdAt: new Date().toISOString(),
  };

  const withBooking = getBookedSlotsForDoctorAndDate('dr-sara', dateISO, [
    userBooking,
  ]);
  assert.ok(withBooking.includes(freeSlot));

  const whileRescheduling = getBookedSlotsForDoctorAndDate(
    'dr-sara',
    dateISO,
    [userBooking],
    'appt-test-1'
  );
  assert.equal(whileRescheduling.includes(freeSlot), false);
});

test('getNearestUpcomingAppointment returns earliest confirmed appointment and ignores cancelled/past ones', () => {
  const base = new Date(2026, 11, 8);
  const seeded = createInitialSeedAppointments(base);
  const nearest = getNearestUpcomingAppointment(seeded, '2026-12-08');

  assert.ok(nearest);
  assert.equal(nearest.doctorId, 'dr-omar');

  const earlierBooking = {
    ...seeded[0],
    id: 'appt-earlier',
    dateISO: '2026-12-08',
    timeSlot: '04:00 م',
    status: 'confirmed' as const,
  };

  const updatedNearest = getNearestUpcomingAppointment(
    [...seeded, earlierBooking],
    '2026-12-08'
  );
  assert.equal(updatedNearest?.id, 'appt-earlier');
});

test('validateBookingInput rejects missing fields or booked slots and accepts valid selections', () => {
  const missingTime = validateBookingInput({
    doctorId: 'dr-sara',
    dateISO: '2026-12-10',
    timeSlot: '',
    service: 'الحشوات التجميلية',
    bookedSlots: ['04:00 م'],
  });
  assert.equal(missingTime.valid, false);
  assert.ok(missingTime.error);

  const collision = validateBookingInput({
    doctorId: 'dr-sara',
    dateISO: '2026-12-10',
    timeSlot: '04:00 م',
    service: 'الحشوات التجميلية',
    bookedSlots: ['04:00 م'],
  });
  assert.equal(collision.valid, false);

  const valid = validateBookingInput({
    doctorId: 'dr-sara',
    dateISO: '2026-12-10',
    timeSlot: '05:00 م',
    service: 'الحشوات التجميلية',
    bookedSlots: ['04:00 م'],
  });
  assert.equal(valid.valid, true);
});

test('generateBookingReference and createClinicAutoReply produce valid Arabic output', () => {
  const ref = generateBookingReference(5432);
  assert.equal(ref, 'لؤلؤة-6432');

  const hoursReply = createClinicAutoReply('ما هي ساعات العمل؟');
  assert.ok(hoursReply.includes('04:00 م'));

  const emergencyReply = createClinicAutoReply('عندي ألم طارئ في السن');
  assert.ok(emergencyReply.includes('د. مصطفى الجبوري'));
});
