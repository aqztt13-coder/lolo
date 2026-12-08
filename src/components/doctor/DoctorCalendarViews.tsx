import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Palmtree,
  User,
} from 'lucide-react';
import type { Appointment, ClinicSettings, Doctor } from '../../types/clinic';
import {
  APPOINTMENT_STATUS_META,
  addDaysISO,
  addMonthsISO,
  buildDailyHourRows,
  buildDoctorMonthGrid,
  buildDoctorWeekGrid,
  formatArabicFullDate,
  formatArabicMonthYear,
  parseISODate,
} from '../../utils/doctorCalendarLogic';
import { formatMinutesToArabicTime } from '../../utils/schedulingEngine';

type CalendarMode = 'day' | 'week' | 'month';

const WEEKDAY_HEADERS_SAT_FIRST = [
  'السبت',
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

interface DoctorCalendarViewsProps {
  appointments: Appointment[];
  doctor: Doctor;
  clinicSettings: ClinicSettings;
  todayISO: string;
  selectedAppointmentId?: string;
  onSelectAppointment: (appt: Appointment) => void;
}

export function DoctorCalendarViews({
  appointments,
  doctor,
  clinicSettings,
  todayISO,
  selectedAppointmentId,
  onSelectAppointment,
}: DoctorCalendarViewsProps) {
  const [mode, setMode] = useState<CalendarMode>('week');
  const [anchorDateISO, setAnchorDateISO] = useState<string>(todayISO);

  const hourRows = useMemo(
    () =>
      buildDailyHourRows(
        clinicSettings.workStartMinutes,
        clinicSettings.workEndMinutes
      ),
    [clinicSettings.workStartMinutes, clinicSettings.workEndMinutes]
  );

  const weekColumns = useMemo(
    () =>
      buildDoctorWeekGrid({
        anchorDateISO,
        todayISO,
        appointments,
        clinicWorkingDays: clinicSettings.workingDays,
        doctorWorkingDays: doctor.workingDays,
        holidays: clinicSettings.holidays,
      }),
    [
      anchorDateISO,
      todayISO,
      appointments,
      clinicSettings.workingDays,
      clinicSettings.holidays,
      doctor.workingDays,
    ]
  );

  const monthCells = useMemo(
    () =>
      buildDoctorMonthGrid({
        anchorDateISO,
        todayISO,
        appointments,
        clinicWorkingDays: clinicSettings.workingDays,
        doctorWorkingDays: doctor.workingDays,
        holidays: clinicSettings.holidays,
      }),
    [
      anchorDateISO,
      todayISO,
      appointments,
      clinicSettings.workingDays,
      clinicSettings.holidays,
      doctor.workingDays,
    ]
  );

  const dayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.dateISO === anchorDateISO)
        .sort((a, b) => (a.startMinute ?? 960) - (b.startMinute ?? 960)),
    [appointments, anchorDateISO]
  );

  const dayDow = parseISODate(anchorDateISO).getDay();
  const isAnchorHoliday = clinicSettings.holidays.includes(anchorDateISO);
  const isAnchorWorkingDay =
    !isAnchorHoliday &&
    clinicSettings.workingDays.includes(dayDow) &&
    (!doctor.workingDays ||
      doctor.workingDays.length === 0 ||
      doctor.workingDays.includes(dayDow));

  const navigate = (direction: -1 | 1) => {
    if (mode === 'day') {
      setAnchorDateISO((prev) => addDaysISO(prev, direction));
    } else if (mode === 'week') {
      setAnchorDateISO((prev) => addDaysISO(prev, direction * 7));
    } else {
      setAnchorDateISO((prev) => addMonthsISO(prev, direction));
    }
  };

  const rangeTitle = useMemo(() => {
    if (mode === 'day') return formatArabicFullDate(anchorDateISO);
    if (mode === 'month') return formatArabicMonthYear(anchorDateISO);
    if (weekColumns.length === 7) {
      return `${weekColumns[0].dayNumber} – ${weekColumns[6].dayNumber} ${formatArabicMonthYear(
        weekColumns[6].dateISO
      )}`;
    }
    return formatArabicMonthYear(anchorDateISO);
  }, [mode, anchorDateISO, weekColumns]);

  return (
    <section className="rounded-2xl bg-white border border-slate-100 shadow-xs overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#F7FAFC] p-1 border border-slate-200/70">
            {[
              { id: 'day', label: 'يومي' },
              { id: 'week', label: 'أسبوعي' },
              { id: 'month', label: 'شهري' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id as CalendarMode)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  mode === item.id
                    ? 'bg-[#25A4C0] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#1A7F96]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAnchorDateISO(todayISO)}
            className="px-3 py-1.5 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-bold transition-colors cursor-pointer"
          >
            اليوم
          </button>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="الفترة السابقة"
            className="w-8 h-8 rounded-xl bg-[#F7FAFC] hover:bg-[#EAF7FA] text-slate-600 hover:text-[#1A7F96] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="text-xs sm:text-sm font-extrabold text-[#1E293B] min-w-[160px] text-center">
            {rangeTitle}
          </span>
          <button
            type="button"
            onClick={() => navigate(1)}
            aria-label="الفترة التالية"
            className="w-8 h-8 rounded-xl bg-[#F7FAFC] hover:bg-[#EAF7FA] text-slate-600 hover:text-[#1A7F96] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* DAILY TIMELINE VIEW */}
      {mode === 'day' && (
        <div className="p-4 space-y-3">
          {!isAnchorWorkingDay && (
            <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-800 font-bold">
              <Palmtree className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                {isAnchorHoliday
                  ? 'هذا اليوم عطلة رسمية معتمدة للعيادة.'
                  : 'هذا اليوم خارج جدول الدوام المعتمد للطبيب.'}
              </span>
            </div>
          )}

          <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
            {hourRows.map((hourMin) => {
              const slotAppts = dayAppointments.filter((a) => {
                const start = a.startMinute ?? 960;
                return start >= hourMin && start < hourMin + 60;
              });
              return (
                <div
                  key={hourMin}
                  className="grid grid-cols-12 min-h-[72px] bg-white"
                >
                  <div className="col-span-3 sm:col-span-2 bg-[#F7FAFC] border-l border-slate-100 p-3 flex items-start justify-center">
                    <span className="text-[11px] font-extrabold text-slate-500 tabular-nums">
                      {formatMinutesToArabicTime(hourMin)}
                    </span>
                  </div>
                  <div className="col-span-9 sm:col-span-10 p-2.5 space-y-2">
                    {slotAppts.length === 0 ? (
                      <div className="h-full flex items-center text-[11px] text-slate-300 font-medium px-2">
                        لا توجد حجوزات في هذه الساعة
                      </div>
                    ) : (
                      slotAppts.map((appt) => {
                        const meta = APPOINTMENT_STATUS_META[appt.status];
                        const isSelected = selectedAppointmentId === appt.id;
                        return (
                          <button
                            key={appt.id}
                            type="button"
                            onClick={() => onSelectAppointment(appt)}
                            className={`w-full text-right rounded-xl p-3 border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-[#EAF7FA] border-[#25A4C0] ring-2 ring-[#25A4C0]/20'
                                : 'bg-[#F7FAFC] hover:bg-[#EAF7FA]/60 border-slate-200/70'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <User className="w-3.5 h-3.5 text-[#25A4C0]" />
                                <span className="text-xs font-extrabold text-[#1E293B]">
                                  {appt.patientName || 'مراجع العيادة'}
                                </span>
                                <span className="text-[10px] text-slate-400 font-semibold">
                                  #{appt.referenceNumber}
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-[#1A7F96]">
                                {appt.serviceName || appt.service} ·{' '}
                                {appt.durationMinutes || 30} دقيقة
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 tabular-nums">
                                <Clock className="w-3 h-3 text-[#25A4C0]" />
                                {appt.timeSlot}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${meta.badgeClass}`}
                              >
                                {meta.labelAr}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEKLY 7-DAY RTL GRID VIEW */}
      {mode === 'week' && (
        <div className="p-4 overflow-x-auto">
          <div className="grid grid-cols-1 md:grid-cols-7 gap-2.5 min-w-0 md:min-w-[720px]">
            {weekColumns.map((col) => (
              <div
                key={col.dateISO}
                className={`rounded-2xl border p-2.5 flex flex-col gap-2 min-h-[220px] ${
                  col.isToday
                    ? 'bg-[#EAF7FA]/45 border-[#25A4C0]/60'
                    : col.isHoliday
                    ? 'bg-amber-50/40 border-amber-200/70'
                    : !col.isWorkingDay
                    ? 'bg-slate-50/80 border-slate-200/60'
                    : 'bg-white border-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAnchorDateISO(col.dateISO);
                    setMode('day');
                  }}
                  className="flex items-center justify-between pb-2 border-b border-slate-100 text-right cursor-pointer group"
                >
                  <div>
                    <p className="text-[11px] font-extrabold text-[#1E293B] group-hover:text-[#1A7F96]">
                      {col.dayName}
                    </p>
                    <p className="text-[10px] text-slate-400 font-semibold">
                      {col.isHoliday
                        ? 'عطلة رسمية'
                        : !col.isWorkingDay
                        ? 'إجازة'
                        : `${col.appointments.length} موعد`}
                    </p>
                  </div>
                  <span
                    className={`w-7 h-7 rounded-xl text-xs font-extrabold flex items-center justify-center tabular-nums ${
                      col.isToday
                        ? 'bg-[#25A4C0] text-white'
                        : 'bg-[#F7FAFC] text-slate-700'
                    }`}
                  >
                    {col.dayNumber}
                  </span>
                </button>

                <div className="space-y-1.5 flex-1">
                  {col.appointments.length === 0 ? (
                    <p className="text-[10px] text-slate-300 text-center py-6">
                      {col.isWorkingDay ? 'جدول متاح' : 'لا يوجد دوام'}
                    </p>
                  ) : (
                    col.appointments.map((appt) => {
                      const meta = APPOINTMENT_STATUS_META[appt.status];
                      const isSelected = selectedAppointmentId === appt.id;
                      return (
                        <button
                          key={appt.id}
                          type="button"
                          onClick={() => onSelectAppointment(appt)}
                          className={`w-full text-right rounded-xl p-2 border transition-all cursor-pointer space-y-1 ${
                            isSelected
                              ? 'bg-[#EAF7FA] border-[#25A4C0]'
                              : 'bg-[#F7FAFC] hover:bg-[#EAF7FA]/50 border-slate-200/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-extrabold text-[#1A7F96] tabular-nums">
                              {appt.timeSlot}
                            </span>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`}
                              title={meta.labelAr}
                            />
                          </div>
                          <p className="text-[11px] font-extrabold text-[#1E293B] truncate">
                            {appt.patientName || 'مراجع'}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {appt.serviceName || appt.service}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MONTHLY RTL CALENDAR VIEW */}
      {mode === 'month' && (
        <div className="p-4 space-y-2">
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAY_HEADERS_SAT_FIRST.map((day) => (
              <div
                key={day}
                className="py-1.5 text-[11px] font-extrabold text-slate-500 bg-[#F7FAFC] rounded-lg"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              const activeCount = cell.appointments.filter(
                (a) => a.status !== 'cancelled'
              ).length;
              return (
                <button
                  key={cell.dateISO}
                  type="button"
                  onClick={() => {
                    setAnchorDateISO(cell.dateISO);
                    setMode('day');
                  }}
                  className={`min-h-[82px] sm:min-h-[96px] rounded-xl p-2 border text-right flex flex-col justify-between transition-all cursor-pointer ${
                    !cell.inCurrentMonth
                      ? 'bg-slate-50/50 border-slate-100 opacity-45'
                      : cell.isToday
                      ? 'bg-[#EAF7FA]/70 border-[#25A4C0] ring-1 ring-[#25A4C0]/30'
                      : cell.isHoliday
                      ? 'bg-amber-50/50 border-amber-200/70'
                      : !cell.isWorkingDay
                      ? 'bg-slate-50 border-slate-100'
                      : 'bg-white hover:border-[#25A4C0]/50 border-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-extrabold tabular-nums ${
                        cell.isToday ? 'text-[#1A7F96]' : 'text-[#1E293B]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {cell.isHoliday && (
                      <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                        عطلة
                      </span>
                    )}
                    {!cell.isHoliday && activeCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#25A4C0] text-white text-[10px] font-extrabold tabular-nums">
                        {activeCount}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 w-full overflow-hidden">
                    {cell.appointments.slice(0, 2).map((appt) => {
                      const meta = APPOINTMENT_STATUS_META[appt.status];
                      return (
                        <div
                          key={appt.id}
                          className="flex items-center gap-1 text-[9px] font-bold text-slate-600 truncate"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                          />
                          <span className="truncate">
                            {appt.patientName || 'مراجع'}
                          </span>
                        </div>
                      );
                    })}
                    {cell.appointments.length > 2 && (
                      <p className="text-[9px] font-extrabold text-[#1A7F96]">
                        +{cell.appointments.length - 2} أخرى
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-[#25A4C0]" />
              انقر على أي يوم لاستعراض الجدول الزمني بالساعة
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
