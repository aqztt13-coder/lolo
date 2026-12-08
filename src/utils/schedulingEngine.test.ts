import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSlotLockId,
  computeRealTimeSlots,
  evaluateDueReminders,
  formatMinutesToArabicTime,
  getAtomicBlocks,
  intervalsOverlap,
  validateSlotAvailability,
  type BookedInterval,
  type ScheduleConfig,
} from './schedulingEngine';

const defaultConfig: ScheduleConfig = {
  workStartMinutes: 16 * 60, // 04:00 PM
  workEndMinutes: 21 * 60,   // 09:00 PM
  slotIntervalMinutes: 30,
  workingDays: [0, 1, 2, 3, 4, 6], // Sat-Thu (Fri=5 off)
  holidays: ['2026-12-25'],
};

test('getAtomicBlocks calculates 15-minute reservation blocks accurately for all service durations', () => {
  assert.deepEqual(getAtomicBlocks(960, 30), [960, 975]);
  assert.deepEqual(getAtomicBlocks(960, 45), [960, 975, 990]);
  assert.deepEqual(getAtomicBlocks(960, 60), [960, 975, 990, 1005]);
  assert.deepEqual(getAtomicBlocks(960, 90), [960, 975, 990, 1005, 1020, 1035]);
  assert.equal(buildSlotLockId('dr-omar', '2026-12-10', 960), 'dr-omar_2026-12-10_960');
});

test('computeRealTimeSlots prevents overlapping appointments and respects service duration & holidays', () => {
  // Friday (day 5) is clinic day off: 2026-12-11 is Friday
  const fridayRes = computeRealTimeSlots({
    doctorId: 'dr-sara',
    dateISO: '2026-12-11',
    durationMinutes: 45,
    config: defaultConfig,
    existingBookings: [],
  });
  assert.equal(fridayRes.closed, true);
  assert.equal(fridayRes.closedReason, 'day_off');

  // Holiday check
  const holidayRes = computeRealTimeSlots({
    doctorId: 'dr-sara',
    dateISO: '2026-12-25',
    durationMinutes: 45,
    config: defaultConfig,
    existingBookings: [],
  });
  assert.equal(holidayRes.closed, true);
  assert.equal(holidayRes.closedReason, 'holiday');

  // Overlap check on Thursday 2026-12-10 with a 60-min booking at 17:00 (1020..1080)
  const existing: BookedInterval[] = [
    {
      appointmentId: 'a1',
      doctorId: 'dr-sara',
      dateISO: '2026-12-10',
      startMinute: 1020,
      endMinute: 1080,
      status: 'confirmed',
    },
  ];

  // For a 60-minute service: 16:30 (990..1050) overlaps 1020..1080 -> must be unavailable!
  const slots60 = computeRealTimeSlots({
    doctorId: 'dr-sara',
    dateISO: '2026-12-10',
    durationMinutes: 60,
    config: defaultConfig,
    existingBookings: existing,
  });

  const slot1600 = slots60.slots.find((s) => s.startMinute === 960);
  const slot1630 = slots60.slots.find((s) => s.startMinute === 990);
  const slot1700 = slots60.slots.find((s) => s.startMinute === 1020);
  const slot1800 = slots60.slots.find((s) => s.startMinute === 1080);

  assert.equal(slot1600?.available, true);
  assert.equal(slot1630?.available, false);
  assert.equal(slot1700?.available, false);
  assert.equal(slot1800?.available, true);
});

test('validateSlotAvailability blocks duplicate locks, overlaps, and out-of-hours bookings', () => {
  const conflict = validateSlotAvailability({
    doctorId: 'dr-zainab',
    dateISO: '2026-12-10',
    startMinute: 960,
    durationMinutes: 90,
    config: defaultConfig,
    existingBookings: [],
    lockedBlockMinutes: [1005], // 16:45 is locked -> overlaps 16:00-17:30!
  });
  assert.equal(conflict.valid, false);

  const exceedsClosing = validateSlotAvailability({
    doctorId: 'dr-zainab',
    dateISO: '2026-12-10',
    startMinute: 20 * 60, // 8:00 PM + 90m = 9:30 PM > 9:00 PM closing
    durationMinutes: 90,
    config: defaultConfig,
    existingBookings: [],
  });
  assert.equal(exceedsClosing.valid, false);

  const ok = validateSlotAvailability({
    doctorId: 'dr-zainab',
    dateISO: '2026-12-10',
    startMinute: 18 * 60, // 6:00 PM - 7:30 PM
    durationMinutes: 90,
    config: defaultConfig,
    existingBookings: [],
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.endMinute, 19 * 60 + 30);
});

test('evaluateDueReminders triggers 24h and 2h notifications without duplicates', () => {
  const now = new Date(2026, 11, 9, 15, 30); // Dec 9, 2026 at 15:30
  const appts = [
    {
      id: 'appt-soon',
      doctorName: 'د. عمر الكاظمي',
      serviceName: 'تقويم الأسنان',
      dateISO: '2026-12-09',
      startMinute: 17 * 60, // 17:00 -> 1.5h away -> triggers 2h reminder
      timeSlot: '05:00 م',
      status: 'confirmed',
    },
    {
      id: 'appt-tomorrow',
      doctorName: 'د. سارة المنصور',
      serviceName: 'تبييض وتنظيف الأسنان',
      dateISO: '2026-12-10',
      startMinute: 14 * 60, // 22.5h away -> triggers 24h reminder
      timeSlot: '02:00 م',
      status: 'confirmed',
    },
  ];

  const firstRun = evaluateDueReminders(appts, new Set(), now);
  assert.equal(firstRun.length, 2);
  assert.ok(firstRun.some((r) => r.type === 'reminder_2h' && r.appointmentId === 'appt-soon'));
  assert.ok(firstRun.some((r) => r.type === 'reminder_24h' && r.appointmentId === 'appt-tomorrow'));

  // Deduplication check
  const secondRun = evaluateDueReminders(
    appts,
    new Set(firstRun.map((r) => r.notifId)),
    now
  );
  assert.equal(secondRun.length, 0);
  assert.equal(intervalsOverlap(960, 1020, 1020, 1080), false);
  assert.equal(formatMinutesToArabicTime(16 * 60), '04:00 م');
});
