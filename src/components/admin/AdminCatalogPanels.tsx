import { useState } from 'react';
import {
  BriefcaseMedical,
  CalendarDays,
  Check,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Save,
  Tag,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { DOCTORS } from '../../data/clinicData';
import type {
  ClinicOffer,
  ClinicSettings,
  DentalService,
  Doctor,
} from '../../types/clinic';
import {
  deleteDoctorAdmin,
  deleteOfferAdmin,
  deleteServiceAdmin,
  makeSafeId,
  saveClinicSettingsAdmin,
  saveDoctorAdmin,
  saveOfferAdmin,
  saveServiceAdmin,
} from '../../services/clinicService';
import { AvatarImage } from '../AvatarImage';

const WEEKDAYS_AR = [
  { num: 6, label: 'السبت' },
  { num: 0, label: 'الأحد' },
  { num: 1, label: 'الاثنين' },
  { num: 2, label: 'الثلاثاء' },
  { num: 3, label: 'الأربعاء' },
  { num: 4, label: 'الخميس' },
  { num: 5, label: 'الجمعة' },
];

// ==================== Doctors Management ====================

export function AdminDoctorsPanel({
  doctors,
  services,
  onNotify,
}: {
  doctors: Doctor[];
  services: DentalService[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [saving, setSaving] = useState(false);

  const startNewDoctor = () => {
    setEditing({
      id: makeSafeId('dr'),
      name: '',
      specialty: '',
      degree: 'بكالوريوس طب وجراحة الفم والأسنان',
      experienceYears: 5,
      experienceLabel: '5 سنوات',
      patientsLabel: '+500',
      rating: 4.8,
      reviewCount: 12,
      services: services.length > 0 ? [services[0].name] : ['الحشوات التجميلية'],
      avatar: DOCTORS[0].avatar,
      bio: '',
      clinicRoom: 'عيادة 1',
      consultationFee: '25,000 د.ع',
      availableDaysLabel: 'السبت إلى الخميس',
      workingDays: [0, 1, 2, 3, 4, 6],
      active: true,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim() || !editing.specialty.trim()) {
      onNotify('يرجى إدخال اسم الطبيب والتخصص.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveDoctorAdmin({
        ...editing,
        experienceLabel: `${editing.experienceYears} سنوات`,
      });
      onNotify(`تم حفظ بيانات ${editing.name} بنجاح.`);
      setEditing(null);
    } catch {
      onNotify('تعذر حفظ بيانات الطبيب.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (doctor: Doctor) => {
    try {
      await deleteDoctorAdmin(doctor.id);
      onNotify(`تم حذف ملف ${doctor.name}.`);
    } catch {
      onNotify('تعذر حذف ملف الطبيب.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1E293B]">إدارة الأطباء</h2>
          <p className="text-xs text-slate-500">
            إضافة وتعديل ملفات أطباء العيادة وتحديد الخدمات وأيام الدوام
          </p>
        </div>
        <button
          type="button"
          onClick={startNewDoctor}
          className="min-h-[42px] px-4 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>إضافة طبيب جديد</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white p-5 border border-[#25A4C0]/30 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1A7F96]">
              {doctors.some((d) => d.id === editing.id)
                ? 'تعديل بيانات الطبيب'
                : 'إضافة طبيب جديد'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                اسم الطبيب
              </label>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="مثال: د. نور العزاوي"
                className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                التخصص الدقيق
              </label>
              <input
                type="text"
                required
                value={editing.specialty}
                onChange={(e) =>
                  setEditing({ ...editing, specialty: e.target.value })
                }
                placeholder="أخصائية تجميل وزراعة الأسنان"
                className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                الدرجة العلمية
              </label>
              <input
                type="text"
                value={editing.degree}
                onChange={(e) => setEditing({ ...editing, degree: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  سنوات الخبرة
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={editing.experienceYears}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      experienceYears: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  أجور الكشف
                </label>
                <input
                  type="text"
                  value={editing.consultationFee}
                  onChange={(e) =>
                    setEditing({ ...editing, consultationFee: e.target.value })
                  }
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                غرفة العيادة
              </label>
              <input
                type="text"
                value={editing.clinicRoom}
                onChange={(e) =>
                  setEditing({ ...editing, clinicRoom: e.target.value })
                }
                className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                صورة الطبيب
              </label>
              <select
                value={editing.avatar}
                onChange={(e) => setEditing({ ...editing, avatar: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              >
                {DOCTORS.map((d) => (
                  <option key={d.id} value={d.avatar}>
                    صورة استوديو ({d.name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              الخدمات التي يقدمها الطبيب
            </label>
            <div className="flex flex-wrap gap-2">
              {services.map((srv) => {
                const checked = editing.services.includes(srv.name);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => {
                      const next = checked
                        ? editing.services.filter((s) => s !== srv.name)
                        : [...editing.services, srv.name];
                      setEditing({
                        ...editing,
                        services: next.length > 0 ? next : [srv.name],
                      });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#25A4C0] text-white border-[#25A4C0]'
                        : 'bg-[#F7FAFC] text-slate-600 border-slate-200'
                    }`}
                  >
                    {srv.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              أيام دوام الطبيب
            </label>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS_AR.map((day) => {
                const active = (editing.workingDays ?? [0, 1, 2, 3, 4, 6]).includes(
                  day.num
                );
                return (
                  <button
                    key={day.num}
                    type="button"
                    onClick={() => {
                      const current = editing.workingDays ?? [0, 1, 2, 3, 4, 6];
                      const next = active
                        ? current.filter((d) => d !== day.num)
                        : [...current, day.num];
                      setEditing({ ...editing, workingDays: next });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EAF7FA] text-[#1A7F96] border-[#25A4C0]'
                        : 'bg-white text-slate-400 border-slate-200'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              نبذة تعريفية
            </label>
            <textarea
              rows={2}
              value={editing.bio}
              onChange={(e) => setEditing({ ...editing, bio: e.target.value })}
              className="w-full p-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.active !== false}
                onChange={(e) =>
                  setEditing({ ...editing, active: e.target.checked })
                }
                className="w-4 h-4 accent-[#25A4C0]"
              />
              <span>الطبيب نشط ومتاح للحجز</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ البيانات'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {doctors.map((docItem) => (
          <div
            key={docItem.id}
            className="rounded-2xl bg-white p-4 border border-slate-100 shadow-xs flex items-start gap-3.5"
          >
            <AvatarImage
              src={docItem.avatar}
              alt={docItem.name}
              className="w-16 h-16 rounded-2xl shrink-0"
              fallbackText="د"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#1E293B] truncate">
                  {docItem.name}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                    docItem.active !== false
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {docItem.active !== false ? 'نشط' : 'متوقف'}
                </span>
              </div>
              <p className="text-xs font-semibold text-[#1A7F96] mt-0.5">
                {docItem.specialty}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {docItem.services.join(' · ')}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(docItem)}
                  className="px-3 py-1.5 rounded-xl bg-[#EAF7FA] hover:bg-[#25A4C0] text-[#1A7F96] hover:text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>تعديل</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(docItem)}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== Services Management ====================

export function AdminServicesPanel({
  services,
  onNotify,
}: {
  services: DentalService[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [editing, setEditing] = useState<DentalService | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    setSaving(true);
    try {
      await saveServiceAdmin(editing);
      onNotify(`تم حفظ خدمة "${editing.name}" بنجاح.`);
      setEditing(null);
    } catch {
      onNotify('تعذر حفظ الخدمة.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1E293B]">
            إدارة الخدمات والأسعار والمدد
          </h2>
          <p className="text-xs text-slate-500">
            تحديد مدة كل خدمة بالدقائق لحساب أوقات المواعيد تلقائياً دون تداخل
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              id: makeSafeId('srv'),
              name: '',
              durationMinutes: 45,
              priceDisplay: '75,000 د.ع',
              priceValue: 75000,
              description: '',
              active: true,
            })
          }
          className="min-h-[42px] px-4 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة خدمة</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white p-5 border border-[#25A4C0]/30 shadow-sm space-y-3.5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                اسم الخدمة
              </label>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                المدة (بالدقائق)
              </label>
              <select
                value={editing.durationMinutes}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    durationMinutes: Number(e.target.value),
                  })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              >
                {[15, 30, 45, 60, 75, 90, 120].map((m) => (
                  <option key={m} value={m}>
                    {m} دقيقة
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                السعر الظاهر للمريض
              </label>
              <input
                type="text"
                required
                value={editing.priceDisplay}
                onChange={(e) =>
                  setEditing({ ...editing, priceDisplay: e.target.value })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                القيمة الرقمية (للتقارير)
              </label>
              <input
                type="number"
                min={0}
                value={editing.priceValue}
                onChange={(e) =>
                  setEditing({ ...editing, priceValue: Number(e.target.value) })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(e) =>
                  setEditing({ ...editing, active: e.target.checked })
                }
                className="w-4 h-4 accent-[#25A4C0]"
              />
              <span>الخدمة مفعّلة</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#25A4C0] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? 'جارٍ الحفظ...' : 'حفظ الخدمة'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.map((srv) => (
          <div
            key={srv.id}
            className="rounded-2xl bg-white p-4 border border-slate-100 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#EAF7FA] text-[#25A4C0] flex items-center justify-center">
                  <BriefcaseMedical className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#1E293B]">
                    {srv.name}
                  </h3>
                  <p className="text-xs font-bold text-[#1A7F96]">
                    {srv.priceDisplay}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-extrabold tabular-nums">
                {srv.durationMinutes} د
              </span>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditing(srv)}
                className="flex-1 py-2 rounded-xl bg-[#EAF7FA] text-[#1A7F96] text-xs font-bold cursor-pointer"
              >
                تعديل
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteServiceAdmin(srv.id);
                    onNotify(`تم حذف خدمة ${srv.name}.`);
                  } catch {
                    onNotify('تعذر حذف الخدمة.', 'error');
                  }
                }}
                className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== Offers Management ====================

export function AdminOffersPanel({
  offers,
  services,
  onNotify,
}: {
  offers: ClinicOffer[];
  services: DentalService[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [editing, setEditing] = useState<{ offer: ClinicOffer; isNew: boolean } | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await saveOfferAdmin(editing.offer, editing.isNew);
      onNotify(`تم حفظ العرض "${editing.offer.title}".`);
      setEditing(null);
    } catch {
      onNotify('تعذر حفظ العرض.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1E293B]">
            إدارة العروض والخصومات
          </h2>
          <p className="text-xs text-slate-500">
            إنشاء وتفعيل العروض الترويجية وأكواد الخصم الظاهرة في تطبيق المرضى
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              isNew: true,
              offer: {
                id: makeSafeId('offer'),
                title: '',
                description: '',
                discountPercent: 20,
                promoCode: 'SMILE20',
                serviceName: services[0]?.name || 'تبييض وتنظيف الأسنان',
                validUntil: '2026-12-31',
                active: true,
              },
            })
          }
          className="min-h-[42px] px-4 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة عرض جديد</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white p-5 border border-[#25A4C0]/30 shadow-sm space-y-3.5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                عنوان العرض
              </label>
              <input
                type="text"
                required
                value={editing.offer.title}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    offer: { ...editing.offer, title: e.target.value },
                  })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                نسبة الخصم (%)
              </label>
              <input
                type="number"
                min={1}
                max={95}
                required
                value={editing.offer.discountPercent}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    offer: {
                      ...editing.offer,
                      discountPercent: Number(e.target.value),
                    },
                  })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                كود الخصم
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={editing.offer.promoCode}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    offer: {
                      ...editing.offer,
                      promoCode: e.target.value.toUpperCase(),
                    },
                  })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                الخدمة المشمولة
              </label>
              <select
                value={editing.offer.serviceName}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    offer: { ...editing.offer, serviceName: e.target.value },
                  })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            value={editing.offer.description}
            onChange={(e) =>
              setEditing({
                ...editing,
                offer: { ...editing.offer, description: e.target.value },
              })
            }
            placeholder="وصف تفاصيل العرض..."
            className="w-full p-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs"
          />

          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.offer.active}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    offer: { ...editing.offer, active: e.target.checked },
                  })
                }
                className="w-4 h-4 accent-[#25A4C0]"
              />
              <span>العرض نشط للمرضى</span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#25A4C0] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? 'جارٍ الحفظ...' : 'حفظ العرض'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {offers.map((offer) => (
          <div
            key={offer.id}
            className="rounded-2xl bg-white p-4 border border-slate-100 shadow-xs space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-lg bg-[#EAF7FA] text-[#1A7F96] text-xs font-extrabold">
                خصم {offer.discountPercent}%
              </span>
              <span
                dir="ltr"
                className="text-xs font-extrabold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg"
              >
                {offer.promoCode}
              </span>
            </div>
            <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-[#25A4C0]" />
              <span>{offer.title}</span>
            </h3>
            <p className="text-xs text-slate-500">{offer.description}</p>
            <p className="text-[11px] font-bold text-[#1A7F96]">
              الخدمة: {offer.serviceName} · صالح حتى {offer.validUntil}
            </p>
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditing({ offer, isNew: false })}
                className="flex-1 py-2 rounded-xl bg-[#EAF7FA] text-[#1A7F96] text-xs font-bold cursor-pointer"
              >
                تعديل
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteOfferAdmin(offer.id);
                    onNotify('تم حذف العرض.');
                  } catch {
                    onNotify('تعذر حذف العرض.', 'error');
                  }
                }}
                className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== Schedule, Holidays & Clinic Settings ====================

export function AdminSchedulePanel({
  settings,
  onNotify,
}: {
  settings: ClinicSettings;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [draft, setDraft] = useState<ClinicSettings>(settings);
  const [newHoliday, setNewHoliday] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleDay = (dayNum: number) => {
    const exists = draft.workingDays.includes(dayNum);
    setDraft({
      ...draft,
      workingDays: exists
        ? draft.workingDays.filter((d) => d !== dayNum)
        : [...draft.workingDays, dayNum],
    });
  };

  const handleAddHoliday = () => {
    if (!newHoliday || draft.holidays.includes(newHoliday)) return;
    setDraft({ ...draft, holidays: [...draft.holidays, newHoliday].sort() });
    setNewHoliday('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveClinicSettingsAdmin(draft);
      onNotify('تم تحديث جدول الدوام والعطل الرسمية وإعدادات العيادة بنجاح.');
    } catch {
      onNotify('تعذر حفظ إعدادات العيادة.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1E293B]">
            إدارة الجداول والعطل وإعدادات العيادة
          </h2>
          <p className="text-xs text-slate-500">
            تتحكم هذه الإعدادات مباشرة بحساب الأوقات المتاحة لحظياً في بوابة المرضى
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="min-h-[42px] px-5 rounded-xl bg-[#25A4C0] hover:bg-[#1A7F96] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white p-5 border border-slate-100 shadow-xs space-y-4">
          <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#25A4C0]" />
            <span>أيام وساعات العمل الرسمية</span>
          </h3>

          <div>
            <p className="text-xs font-bold text-slate-600 mb-2">أيام الدوام:</p>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS_AR.map((day) => {
                const active = draft.workingDays.includes(day.num);
                return (
                  <button
                    key={day.num}
                    type="button"
                    onClick={() => toggleDay(day.num)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#25A4C0] text-white border-[#25A4C0]'
                        : 'bg-[#F7FAFC] text-slate-500 border-slate-200'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{day.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                بداية الدوام
              </label>
              <select
                value={draft.workStartMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, workStartMinutes: Number(e.target.value) })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              >
                {[9, 10, 12, 14, 15, 16, 17].map((h) => (
                  <option key={h} value={h * 60}>
                    {h > 12 ? `${h - 12}:00 م` : `${h}:00 ص`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                نهاية الدوام
              </label>
              <select
                value={draft.workEndMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, workEndMinutes: Number(e.target.value) })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              >
                {[18, 19, 20, 21, 22, 23].map((h) => (
                  <option key={h} value={h * 60}>
                    {h - 12}:00 م
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                فاصل الفترات
              </label>
              <select
                value={draft.slotIntervalMinutes}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    slotIntervalMinutes: Number(e.target.value),
                  })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              >
                {[15, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    كل {m} دقيقة
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <h4 className="text-xs font-extrabold text-[#1E293B] flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-[#25A4C0]" />
              <span>العطل الرسمية والأيام المغلقة</span>
            </h4>
            <div className="flex gap-2">
              <input
                type="date"
                value={newHoliday}
                onChange={(e) => setNewHoliday(e.target.value)}
                className="flex-1 h-10 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              />
              <button
                type="button"
                onClick={handleAddHoliday}
                className="px-4 rounded-xl bg-[#EAF7FA] text-[#1A7F96] text-xs font-bold cursor-pointer"
              >
                إضافة عطلة
              </button>
            </div>
            {draft.holidays.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {draft.holidays.map((h) => (
                  <span
                    key={h}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold"
                  >
                    <span>{h}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          holidays: draft.holidays.filter((x) => x !== h),
                        })
                      }
                      className="cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-100 shadow-xs space-y-3.5">
          <h3 className="text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#25A4C0]" />
            <span>معلومات وموقع العيادة على الخريطة</span>
          </h3>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              اسم العيادة
            </label>
            <input
              type="text"
              value={draft.clinicName}
              onChange={(e) => setDraft({ ...draft, clinicName: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              العنوان التفصيلي
            </label>
            <input
              type="text"
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              رقم هاتف الاستقبال
            </label>
            <input
              type="text"
              dir="ltr"
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                خط العرض (Lat)
              </label>
              <input
                type="number"
                step="0.0001"
                value={draft.lat}
                onChange={(e) =>
                  setDraft({ ...draft, lat: Number(e.target.value) })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                خط الطول (Lng)
              </label>
              <input
                type="number"
                step="0.0001"
                value={draft.lng}
                onChange={(e) =>
                  setDraft({ ...draft, lng: Number(e.target.value) })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F7FAFC] border border-slate-200 text-xs font-bold"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
