import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDoctorMonthGrid,
  buildDoctorWeekGrid,
  categorizeDoctorAppointments,
  validateDoctorStatusTransition,
} from './doctorCalendarLogic';

test('validateDoctorStatusTransition enforces valid clinical progression and blocks direct doctor cancellations', () => {
  assert.equal(validateDoctorStatusTransition('pending', 'confirmed', 'doctor').valid, true);
  assert.equal(validateDoctorStatusTransition('confirmed', 'checked_in', 'doctor').valid, true);
  assert.equal(validateDoctorStatusTransition('checked_in', 'in_progress', 'doctor').valid, true);
  assert.equal(validateDoctorStatusTransition('in_progress', 'completed', 'doctor').valid, true);
  assert.equal(validateDoctorStatusTransition('confirmed', 'no_show', 'doctor').valid, true);

  // Doctor must request cancellation through reception
  const cancelAttempt = validateDoctorStatusTransition('confirmed', 'cancelled', 'doctor');
  assert.equal(cancelAttempt.valid, false);
  assert.ok(cancelAttempt.error?.includes('الاستقبال'));

  // Completed appointments cannot move backwards
  assert.equal(validateDoctorStatusTransition('completed', 'in_progress', 'doctor').valid, false);
  assert.equal(validateDoctorStatusTransition('no_show', 'completed', 'doctor').valid, false);
});

test('categorizeDoctorAppointments separates today, upcoming, pending, completed, and cancelled/no_show accurately', () => {
  const sample = [
    { id: '1', dateISO: '2026-12-10', startMinute: 960, status: 'pending' },
    { id: '2', dateISO: '2026-12-10', startMinute: 1020, status: 'checked_in' },
    { id: '3', dateISO: '2026-12-11', startMinute: 960, status: 'confirmed' },
    { id: '4', dateISO: '2026-12-09', startMinute: 960, status: 'completed' },
    { id: '5', dateISO: '2026-12-10', startMinute: 1080, status: 'cancelled' },
    { id: '6', dateISO: '2026-12-08', startMinute: 960, status: 'no_show' },
  ];

  const grouped = categorizeDoctorAppointments(sample, '2026-12-10');
  assert.deepEqual(
    grouped.today.map((a) => a.id),
    ['1', '2']
  );
  assert.deepEqual(
    grouped.upcoming.map((a) => a.id),
    ['1', '2', '3']
  );
  assert.deepEqual(
    grouped.pending.map((a) => a.id),
    ['1']
  );
  assert.deepEqual(
    grouped.completed.map((a) => a.id),
    ['4']
  );
  assert.deepEqual(
    grouped.cancelled.map((a) => a.id),
    ['5', '6']
  );
});

test('buildDoctorWeekGrid builds 7-day Saturday-to-Friday calendar honoring holidays and working days', () => {
  const week = buildDoctorWeekGrid({
    anchorDateISO: '2026-12-09', // Wednesday
    todayISO: '2026-12-09',
    appointments: [
      { id: 'a1', dateISO: '2026-12-09', startMinute: 1020 },
      { id: 'a2', dateISO: '2026-12-09', startMinute: 960 },
    ],
    clinicWorkingDays: [0, 1, 2, 3, 4, 6],
    doctorWorkingDays: [0, 1, 2, 3, 6],
    holidays: ['2026-12-10'],
  });

  assert.equal(week.length, 7);
  assert.equal(week[0].dayOfWeek, 6); // Saturday
  assert.equal(week[6].dayOfWeek, 5); // Friday
  assert.equal(week[6].isWorkingDay, false); // Friday closed
  const thursday = week.find((c) => c.dateISO === '2026-12-10');
  assert.equal(thursday?.isHoliday, true);
  assert.equal(thursday?.isWorkingDay, false);

  const wednesday = week.find((c) => c.dateISO === '2026-12-09');
  assert.equal(wednesday?.isToday, true);
  assert.deepEqual(
    wednesday?.appointments.map((a) => a.id),
    ['a2', 'a1']
  );
});

test('buildDoctorMonthGrid builds aligned multi-week month grid with accurate day counts', () => {
  const month = buildDoctorMonthGrid({
    anchorDateISO: '2026-12-09',
    todayISO: '2026-12-09',
    appointments: [{ id: 'm1', dateISO: '2026-12-15', startMinute: 960 }],
    clinicWorkingDays: [0, 1, 2, 3, 4, 6],
    holidays: ['2026-12-25'],
  });

  assert.equal(month.length % 7, 0);
  const inMonth = month.filter((c) => c.inCurrentMonth);
  assert.equal(inMonth.length, 31);
  assert.equal(month.find((c) => c.dateISO === '2026-12-15')?.appointments.length, 1);
  assert.equal(month.find((c) => c.dateISO === '2026-12-25')?.isHoliday, true);
});
