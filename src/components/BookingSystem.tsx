import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Calendar,
  Check,
  Clock,
  Download,
  Mail,
  Phone,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BOOKING_VALIDATION,
  STUDIO_CONTACT,
  STUDIO_SERVICES,
  THERAPISTS,
  type StudioService,
  type TherapistId,
} from '../data/studioData';

interface BookedSlotDoc {
  id: string;
  date: string;
  time: string;
  therapist: TherapistId;
  serviceId: string;
  durationMin: number;
  status: 'booked';
  bookingId: string;
}

interface LocalBookingReceipt {
  id: string;
  serviceName: string;
  therapistName: string;
  date: string;
  time: string;
  durationMin: number;
  priceCzk: number;
  isOnRequest: boolean;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  note: string;
  emailStatus: 'sent' | 'sent_studio' | 'needs_activation' | 'fallback';
}

interface BookingSystemProps {
  preselectedServiceId: string | null;
  preselectedTherapistId: TherapistId | null;
  onClearPreselection?: () => void;
}

const LOCAL_BOOKINGS_STORAGE_KEY = 'masaze_ladvi_local_bookings_v1';
const STUDIO_NOTIFICATION_EMAIL = STUDIO_CONTACT.email; // vimtolipnezty@gmail.com
// Public client-side Web3Forms form identifier bound to vimtolipnezty@gmail.com
const DEFAULT_WEB3FORMS_ACCESS_KEY = '0e922995-3cac-460c-ae78-4bf5479aae9c';

const WEEKDAY_SHORT_CS = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
const WEEKDAY_HEADER_MON_FIRST = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];
const MONTH_NAMES_CS = [
  'ledna',
  'února',
  'března',
  'dubna',
  'května',
  'června',
  'července',
  'srpna',
  'září',
  'října',
  'listopadu',
  'prosince',
];
const MONTH_TITLES_CS = [
  'Leden',
  'Únor',
  'Březen',
  'Duben',
  'Květen',
  'Červen',
  'Červenec',
  'Srpen',
  'Září',
  'Říjen',
  'Listopad',
  'Prosinec',
];

const REGULAR_HOURS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
];

const ON_REQUEST_HOURS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

function toLocalIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isWeekendOrFriday(d: Date): boolean {
  const dow = d.getDay(); // 0=Sun, 5=Fri, 6=Sat
  return dow === 5 || dow === 6 || dow === 0;
}

function formatCzechDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = WEEKDAY_SHORT_CS[dt.getDay()];
  return `${weekday} ${d}. ${MONTH_NAMES_CS[m - 1]} ${y}`;
}

function generateBookingId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `bk_${Date.now().toString(36)}_${randomPart}`;
}

function loadLocalBookings(): LocalBookingReceipt[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_BOOKINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalBookingReceipt[]) : [];
  } catch {
    return [];
  }
}

function saveLocalBookings(items: LocalBookingReceipt[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_BOOKINGS_STORAGE_KEY,
      JSON.stringify(items.slice(0, 20))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function downloadIcsFile(booking: {
  serviceName: string;
  therapistName: string;
  date: string;
  time: string;
  durationMin: number;
  priceCzk: number;
}) {
  const [year, month, day] = booking.date.split('-').map(Number);
  const [hour, minute] = booking.time.split(':').map(Number);
  const start = new Date(year, month - 1, day, hour, minute, 0);
  const end = new Date(start.getTime() + booking.durationMin * 60 * 1000);

  const fmt = (dt: Date) =>
    `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(
      dt.getDate()
    ).padStart(2, '0')}T${String(dt.getHours()).padStart(2, '0')}${String(
      dt.getMinutes()
    ).padStart(2, '0')}00`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Masaze na Ladvi//Rezervace//CS',
    'BEGIN:VEVENT',
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${booking.serviceName} — ${booking.therapistName} (Masáže na Ládví)`,
    `LOCATION:${STUDIO_CONTACT.addressLine1}, ${STUDIO_CONTACT.addressLine2}`,
    `DESCRIPTION:Cena: ${booking.priceCzk} Kč. Kontakt: Václav +420 727 977 073, Honza +420 728 767 072.`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `rezervace-masaze-ladvi-${booking.date}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function buildMailtoFallbackUrl(booking: {
  id: string;
  serviceName: string;
  therapistName: string;
  date: string;
  time: string;
  durationMin: number;
  priceCzk: number;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  note: string;
}): string {
  const dateLabel = formatCzechDate(booking.date);
  const subject = `Rezervace: ${booking.serviceName} — ${dateLabel} v ${booking.time} (${booking.therapistName})`;
  const body = [
    `Dobrý den, posílám souhrn mé online rezervace:`,
    ``,
    `Procedura: ${booking.serviceName} (${booking.durationMin} min / ${booking.priceCzk.toLocaleString('cs-CZ')} Kč)`,
    `Terapeut: ${booking.therapistName}`,
    `Termín: ${dateLabel} v ${booking.time}`,
    `Kód rezervace: ${booking.id}`,
    ``,
    `Jméno: ${booking.clientName}`,
    `Telefon: ${booking.clientPhone}`,
    `E-mail: ${booking.clientEmail}`,
    `Poznámka: ${booking.note || 'Bez poznámky'}`,
  ].join('\n');

  return `mailto:${STUDIO_NOTIFICATION_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutCode = 'TIMEOUT'
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutCode));
    }, timeoutMs);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function sendBookingEmails(payload: {
  bookingId: string;
  serviceName: string;
  therapistName: string;
  date: string;
  time: string;
  durationMin: number;
  priceCzk: number;
  isOnRequest: boolean;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  note: string;
  website: string;
}): Promise<'sent' | 'sent_studio' | 'needs_activation' | 'fallback'> {
  const isStaticGithubPages =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase().endsWith('.github.io');

  const configuredApiBase = (
    (import.meta.env.VITE_BOOKING_API_URL as string | undefined) || ''
  )
    .trim()
    .replace(/\/+$/, '');

  const dateLabel = formatCzechDate(payload.date);
  const priceLabel = `${payload.priceCzk.toLocaleString('cs-CZ')} Kč`;
  const modeLabel = payload.isOnRequest
    ? 'Požadavek na termín (Dle domluvy — Pá–Ne)'
    : 'Potvrzená online rezervace (Po–Čt)';

  // 1. Primary path: own server-side SMTP / Resend endpoint (AI Studio / Cloud Run or configured API URL)
  const notifyEndpoint = configuredApiBase
    ? `${configuredApiBase}/api/bookings/notify`
    : !isStaticGithubPages
      ? '/api/bookings/notify'
      : null;

  if (notifyEndpoint) {
    try {
      const res = await fetchWithTimeout(
        notifyEndpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'fetch',
          },
          body: JSON.stringify(payload),
        },
        6000
      );

      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = (await res.json()) as {
            sent?: boolean;
            configured?: boolean;
          };
          if (data.configured && data.sent) {
            return 'sent';
          }
        }
      }
    } catch {
      // Backend unavailable or timed out — continue to static fallback options
    }
  }

  // 2. Fast static-site path: Web3Forms (works reliably on GitHub Pages in ~100ms)
  const web3FormsKey = (
    (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY as string | undefined) ||
    DEFAULT_WEB3FORMS_ACCESS_KEY
  ).trim();

  if (web3FormsKey) {
    try {
      const res = await fetchWithTimeout(
        'https://api.web3forms.com/submit',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            access_key: web3FormsKey,
            subject: `Nová rezervace: ${payload.serviceName} — ${dateLabel} v ${payload.time} (${payload.therapistName})`,
            from_name: 'Masáže na Ládví — Online rezervace',
            name: payload.clientName,
            email: payload.clientEmail,
            replyto: payload.clientEmail,
            botcheck: false,
            Režim: modeLabel,
            Procedura: payload.serviceName,
            Terapeut: payload.therapistName,
            'Datum a čas': `${dateLabel} v ${payload.time}`,
            'Délka a cena': `${payload.durationMin} min / ${priceLabel}`,
            'Jméno klienta': payload.clientName,
            Telefon: payload.clientPhone,
            'E-mail klienta': payload.clientEmail,
            Poznámka: payload.note || 'Bez poznámky',
            'Kód rezervace': payload.bookingId,
          }),
        },
        8000
      );

      if (res.ok) {
        const data = (await res.json()) as { success?: boolean };
        if (data.success) {
          return 'sent_studio';
        }
      }
    } catch {
      // Continue to FormSubmit
    }
  }

  // 3. Zero-config FormSubmit fallback using FormData (avoids CORS OPTIONS preflight)
  try {
    const autoresponseText = [
      `Dobrý den, ${payload.clientName},`,
      ``,
      payload.isOnRequest
        ? `děkujeme za váš požadavek na termín v režimu „Dle domluvy“. Václav nebo Honza se vám brzy ozve pro potvrzení hodiny.`
        : `děkujeme za vaši rezervaci v Masážích na Ládví. Váš termín je zapsán:`,
      ``,
      `Procedura: ${payload.serviceName} (${payload.durationMin} min / ${priceLabel})`,
      `Terapeut: ${payload.therapistName}`,
      `Datum a čas: ${dateLabel} v ${payload.time}`,
      `Kód rezervace: ${payload.bookingId}`,
      ``,
      `Adresa studia: Střelničná 1660/31, 182 00 Praha 8 (OD Ládví, metro C Ládví)`,
      `Kontakt pro případnou změnu termínu: Václav +420 727 977 073 | Honza +420 728 767 072`,
    ].join('\n');

    const formData = new FormData();
    formData.append('name', payload.clientName);
    formData.append('email', payload.clientEmail);
    formData.append('_replyto', payload.clientEmail);
    formData.append(
      '_subject',
      `Nová rezervace: ${payload.serviceName} — ${dateLabel} v ${payload.time} (${payload.therapistName})`
    );
    formData.append('_autoresponse', autoresponseText);
    formData.append('_template', 'table');
    formData.append('_captcha', 'false');
    formData.append('Režim', modeLabel);
    formData.append('Procedura', payload.serviceName);
    formData.append('Terapeut', payload.therapistName);
    formData.append('Datum a čas', `${dateLabel} v ${payload.time}`);
    formData.append('Délka a cena', `${payload.durationMin} min / ${priceLabel}`);
    formData.append('Jméno klienta', payload.clientName);
    formData.append('Telefon', payload.clientPhone);
    formData.append('E-mail klienta', payload.clientEmail);
    formData.append('Poznámka', payload.note || 'Bez poznámky');
    formData.append('Kód rezervace', payload.bookingId);

    const formSubmitRes = await fetchWithTimeout(
      `https://formsubmit.co/ajax/${encodeURIComponent(STUDIO_NOTIFICATION_EMAIL)}`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: formData,
      },
      7000
    );

    if (formSubmitRes.ok) {
      const result = (await formSubmitRes.json()) as {
        success?: string | boolean;
        message?: string;
      };
      const msg = (result.message || '').toLowerCase();
      if (msg.includes('activation') || msg.includes('activate')) {
        return 'needs_activation';
      }
      if (result.success === 'true' || result.success === true) {
        return 'sent';
      }
    }
  } catch {
    // External relay unavailable/timed out — fallback to 1-click mailto
  }

  return 'fallback';
}

export function BookingSystem({
  preselectedServiceId,
  preselectedTherapistId,
  onClearPreselection,
}: BookingSystemProps) {
  const [activeTab, setActiveTab] = useState<'new' | 'mine'>('new');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'masaze' | 'rehabilitace'>('all');

  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    preselectedServiceId || 'uvolnujici-60'
  );
  const [selectedTherapist, setSelectedTherapist] = useState<TherapistId>(
    preselectedTherapistId || 'vaclav'
  );

  // Build rolling 31-day window (today through +30 calendar days)
  const calendarDays = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const list: {
      date: Date;
      iso: string;
      dayNum: number;
      monthIdx: number;
      year: number;
      isOnRequest: boolean;
      isToday: boolean;
    }[] = [];
    for (let i = 0; i <= 30; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      list.push({
        date: d,
        iso: toLocalIsoDate(d),
        dayNum: d.getDate(),
        monthIdx: d.getMonth(),
        year: d.getFullYear(),
        isOnRequest: isWeekendOrFriday(d),
        isToday: i === 0,
      });
    }
    return list;
  }, []);

  const todayIso = calendarDays[0].iso;

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const firstRegular = calendarDays.find((d) => !d.isOnRequest && !d.isToday);
    return firstRegular ? firstRegular.iso : calendarDays[0].iso;
  });
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  // Simple client form state (no login required)
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [note, setNote] = useState('');
  const [honeypotWebsite, setHoneypotWebsite] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitStepLabel, setSubmitStepLabel] = useState('Odesílám rezervaci…');
  const [quotaError, setQuotaError] = useState(false);

  // Live Firestore public occupancy locks
  const [bookedSlots, setBookedSlots] = useState<BookedSlotDoc[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);

  // Saved receipts on this device (localStorage)
  const [localBookings, setLocalBookings] = useState<LocalBookingReceipt[]>(() =>
    loadLocalBookings()
  );

  // Active confirmation receipt
  const [confirmedReceipt, setConfirmedReceipt] =
    useState<LocalBookingReceipt | null>(null);

  // Sync external preselections (e.g. clicking "Vyzkoušejte tuto metodu" or therapist CTA)
  useEffect(() => {
    if (preselectedServiceId) {
      const found = STUDIO_SERVICES.find((s) => s.id === preselectedServiceId);
      if (found) {
        setSelectedServiceId(found.id);
        setActiveTab('new');
        setConfirmedReceipt(null);
        if (!found.therapists.includes(selectedTherapist)) {
          setSelectedTherapist(found.therapists[0]);
        }
      }
      onClearPreselection?.();
    }
  }, [preselectedServiceId, selectedTherapist, onClearPreselection]);

  useEffect(() => {
    if (preselectedTherapistId) {
      setSelectedTherapist(preselectedTherapistId);
      setActiveTab('new');
      setConfirmedReceipt(null);
      const currentService = STUDIO_SERVICES.find((s) => s.id === selectedServiceId);
      if (currentService && !currentService.therapists.includes(preselectedTherapistId)) {
        const compatible = STUDIO_SERVICES.find((s) =>
          s.therapists.includes(preselectedTherapistId)
        );
        if (compatible) setSelectedServiceId(compatible.id);
      }
      onClearPreselection?.();
    }
  }, [preselectedTherapistId, selectedServiceId, onClearPreselection]);

  // Subscribe to public non-PII bookedSlots (live 30-day calendar occupancy)
  useEffect(() => {
    const slotsPath = 'bookedSlots';
    const slotsQuery = query(
      collection(db, slotsPath),
      where('status', '==', 'booked'),
      where('date', '>=', todayIso),
      limit(300)
    );

    const unsub = onSnapshot(
      slotsQuery,
      (snap) => {
        const docs: BookedSlotDoc[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BookedSlotDoc, 'id'>),
        }));
        setBookedSlots(docs);
        setSlotsLoading(false);
      },
      (err) => {
        setSlotsLoading(false);
        if (err.message.toLowerCase().includes('quota exceeded')) {
          setQuotaError(true);
          return;
        }
        try {
          handleFirestoreError(err, OperationType.LIST, slotsPath);
        } catch {
          // Structured error logged
        }
      }
    );

    return unsub;
  }, [todayIso]);

  const selectedService: StudioService = useMemo(
    () =>
      STUDIO_SERVICES.find((s) => s.id === selectedServiceId) || STUDIO_SERVICES[1],
    [selectedServiceId]
  );

  const effectiveTherapist: TherapistId = selectedService.therapists.includes(
    selectedTherapist
  )
    ? selectedTherapist
    : selectedService.therapists[0];

  const selectedTherapistProfile =
    THERAPISTS.find((t) => t.id === effectiveTherapist) || THERAPISTS[0];

  const filteredServices = useMemo(() => {
    if (categoryFilter === 'all') return STUDIO_SERVICES;
    return STUDIO_SERVICES.filter((s) => s.category === categoryFilter);
  }, [categoryFilter]);

  const bookedSlotSet = useMemo(() => {
    const set = new Set<string>();
    for (const slot of bookedSlots) {
      if (slot.status === 'booked') {
        set.add(`${slot.date}_${slot.time}_${slot.therapist}`);
      }
    }
    return set;
  }, [bookedSlots]);

  const selectedDayInfo =
    calendarDays.find((d) => d.iso === selectedDate) || calendarDays[0];

  const nowHour = new Date().getHours();

  const availableHoursForDay = useMemo(() => {
    const baseHours = selectedDayInfo.isOnRequest ? ON_REQUEST_HOURS : REGULAR_HOURS;
    return baseHours.map((time) => {
      const hourInt = parseInt(time.split(':')[0], 10);
      const isPastToday = selectedDayInfo.isToday && hourInt <= nowHour;
      const isBooked = bookedSlotSet.has(
        `${selectedDayInfo.iso}_${time}_${effectiveTherapist}`
      );
      return {
        time,
        disabled: isPastToday || isBooked,
        reason: isBooked ? 'Obsazeno' : isPastToday ? 'Uplynulo' : 'Volné',
      };
    });
  }, [selectedDayInfo, bookedSlotSet, effectiveTherapist, nowHour]);

  useEffect(() => {
    if (!selectedTime) return;
    const match = availableHoursForDay.find((h) => h.time === selectedTime);
    if (!match || match.disabled) {
      setSelectedTime(null);
    }
  }, [availableHoursForDay, selectedTime]);

  const monthBlocks = useMemo(() => {
    const map = new Map<
      string,
      { label: string; leadingBlanks: number; days: typeof calendarDays }
    >();
    for (const item of calendarDays) {
      const key = `${item.year}-${item.monthIdx}`;
      if (!map.has(key)) {
        const jsDow = item.date.getDay(); // 0=Sun..6=Sat
        const monFirstIdx = (jsDow + 6) % 7;
        map.set(key, {
          label: `${MONTH_TITLES_CS[item.monthIdx]} ${item.year}`,
          leadingBlanks: monFirstIdx,
          days: [],
        });
      }
      map.get(key)!.days.push(item);
    }
    return Array.from(map.entries()).map(([key, val]) => ({ key, ...val }));
  }, [calendarDays]);

  const countFreeSlotsForDay = (day: (typeof calendarDays)[number]) => {
    const hours = day.isOnRequest ? ON_REQUEST_HOURS : REGULAR_HOURS;
    let count = 0;
    for (const time of hours) {
      const hourInt = parseInt(time.split(':')[0], 10);
      if (day.isToday && hourInt <= nowHour) continue;
      if (!bookedSlotSet.has(`${day.iso}_${time}_${effectiveTherapist}`)) {
        count++;
      }
    }
    return count;
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedTime) {
      setFormError('Vyberte prosím konkrétní hodinu z volných termínů v kalendáři.');
      return;
    }

    const trimmedName = clientName.trim().slice(0, BOOKING_VALIDATION.clientNameMax);
    const trimmedEmail = clientEmail.trim().slice(0, BOOKING_VALIDATION.clientEmailMax);
    const trimmedPhone = clientPhone.trim().slice(0, BOOKING_VALIDATION.clientPhoneMax);
    const trimmedNote = note.trim().slice(0, BOOKING_VALIDATION.noteMax);

    if (trimmedName.length < BOOKING_VALIDATION.clientNameMin) {
      setFormError('Zadejte prosím své celé jméno (alespoň 2 znaky).');
      return;
    }
    if (
      trimmedEmail.length < BOOKING_VALIDATION.clientEmailMin ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      setFormError('Zadejte prosím platnou e-mailovou adresu pro zaslání potvrzení.');
      return;
    }
    if (!BOOKING_VALIDATION.clientPhonePattern.test(trimmedPhone)) {
      setFormError(
        'Zadejte prosím platné telefonní číslo (např. +420 777 123 456).'
      );
      return;
    }

    const slotId = `${selectedDate}_${selectedTime.replace(':', '')}_${effectiveTherapist}`;
    const bookingId = generateBookingId();
    const status = selectedDayInfo.isOnRequest ? 'pending_request' : 'confirmed';

    setSubmitting(true);
    setSubmitStepLabel('Ukládám termín do kalendáře…');
    try {
      // 1. Atomically reserve the calendar slot + write private dropbox record in Firestore
      const batch = writeBatch(db);
      const slotRef = doc(db, 'bookedSlots', slotId);
      const bookingRef = doc(db, 'bookings', bookingId);
      const ts = serverTimestamp();

      batch.set(slotRef, {
        date: selectedDate,
        time: selectedTime,
        therapist: effectiveTherapist,
        serviceId: selectedService.id,
        durationMin: selectedService.durationMin,
        status: 'booked',
        bookingId,
        createdAt: ts,
        updatedAt: ts,
      });

      batch.set(bookingRef, {
        slotId,
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        priceCzk: selectedService.priceCzk,
        durationMin: selectedService.durationMin,
        therapist: effectiveTherapist,
        therapistName: selectedTherapistProfile.name,
        date: selectedDate,
        time: selectedTime,
        isOnRequest: selectedDayInfo.isOnRequest,
        status,
        clientName: trimmedName,
        clientEmail: trimmedEmail,
        clientPhone: trimmedPhone,
        note: trimmedNote,
        createdAt: ts,
        updatedAt: ts,
      });

      try {
        await withTimeout(batch.commit(), 8000, 'FIRESTORE_TIMEOUT');
      } catch (dbErr) {
        const dbMsg = dbErr instanceof Error ? dbErr.message : String(dbErr);
        // Only abort if the slot was already taken or quota exceeded; if network timed out, still send emails!
        if (dbMsg !== 'FIRESTORE_TIMEOUT') {
          throw dbErr;
        }
      }

      // 2. Send booking details to vimtolipnezty@gmail.com AND confirmation to client email
      setSubmitStepLabel('Odesílám potvrzení na e-mail…');
      const emailStatus = await sendBookingEmails({
        bookingId,
        serviceName: selectedService.name,
        therapistName: selectedTherapistProfile.name,
        date: selectedDate,
        time: selectedTime,
        durationMin: selectedService.durationMin,
        priceCzk: selectedService.priceCzk,
        isOnRequest: selectedDayInfo.isOnRequest,
        clientName: trimmedName,
        clientEmail: trimmedEmail,
        clientPhone: trimmedPhone,
        note: trimmedNote,
        website: honeypotWebsite,
      });

      const receipt: LocalBookingReceipt = {
        id: bookingId,
        serviceName: selectedService.name,
        therapistName: selectedTherapistProfile.name,
        date: selectedDate,
        time: selectedTime,
        durationMin: selectedService.durationMin,
        priceCzk: selectedService.priceCzk,
        isOnRequest: selectedDayInfo.isOnRequest,
        clientName: trimmedName,
        clientEmail: trimmedEmail,
        clientPhone: trimmedPhone,
        note: trimmedNote,
        emailStatus,
      };

      const nextLocal = [receipt, ...localBookings];
      setLocalBookings(nextLocal);
      saveLocalBookings(nextLocal);

      setConfirmedReceipt(receipt);
      setSelectedTime(null);
      setNote('');

      window.setTimeout(() => {
        document
          .getElementById('rezervace')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('quota exceeded')) {
        setQuotaError(true);
      } else if (msg.toLowerCase().includes('permission')) {
        setFormError(
          'Tento termín si mezitím rezervoval jiný klient. Vyberte prosím jinou volnou hodinu.'
        );
        try {
          handleFirestoreError(err, OperationType.WRITE, `bookings/${bookingId}`);
        } catch {
          // Structured error logged
        }
      } else {
        setFormError(
          'Rezervaci se nepodařilo odeslat. Zkontrolujte prosím připojení k internetu a zkuste to znovu.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="rezervace" className="py-20 md:py-28 bg-white border-y border-[#E1E6E3]">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8">
        {/* Section header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-[#E1E6E3]">
          <div className="max-w-2xl">
            <p className="text-xs font-mono text-[#14533C] mb-3">
              Online kalendář · 30 dní dopředu · Bez přihlašování
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#111A17] mb-3">
              Rezervace masáží a rehabilitací
            </h2>
            <p className="text-sm md:text-base text-[#4A5852] leading-relaxed">
              Zvolte si terapii, maséra a přesnou hodinu až měsíc dopředu a odešlete jednoduchý
              formulář. Potvrzení termínu přijde ihned na váš e-mail i do studia.
            </p>
          </div>

          {localBookings.length > 0 && (
            <div className="w-full lg:w-auto">
              <div
                role="tablist"
                aria-label="Režim rezervací"
                className="flex flex-wrap sm:inline-flex w-full sm:w-auto items-center p-1 bg-[#F2F5F3] border border-[#E1E6E3] gap-1 sm:gap-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'new'}
                  onClick={() => setActiveTab('new')}
                  className={`flex-1 sm:flex-initial text-center px-3 sm:px-4 py-2.5 sm:py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'new'
                      ? 'bg-[#111A17] text-white'
                      : 'text-[#4A5852] hover:text-[#111A17]'
                  }`}
                >
                  Nová rezervace
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'mine'}
                  onClick={() => setActiveTab('mine')}
                  className={`flex-1 sm:flex-initial text-center px-3 sm:px-4 py-2.5 sm:py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'mine'
                      ? 'bg-[#111A17] text-white'
                      : 'text-[#4A5852] hover:text-[#111A17]'
                  }`}
                >
                  Moje odeslané ({localBookings.length})
                </button>
              </div>
            </div>
          )}
        </div>

        {quotaError && (
          <div className="mt-8 p-6 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#7F1D1D]">
            <p className="font-semibold mb-1">
              Denní bezplatná kvóta databáze Firestore byla vyčerpána.
            </p>
            <p className="leading-relaxed">
              Kvóta se automaticky obnoví další den o půlnoci tichomořského času. Správce může
              navýšit limit v{' '}
              <a
                href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`}
                target="_blank"
                rel="noreferrer"
                className="underline font-medium"
              >
                konzoli Firebase
              </a>
              , případně si termín domluvte telefonicky na +420 727 977 073.
            </p>
          </div>
        )}

        {/* TAB 1: NEW RESERVATION */}
        {activeTab === 'new' && (
          <div className="pt-10">
            {confirmedReceipt ? (
              <div className="max-w-2xl mx-auto border border-[#14533C]/30 bg-[#F8FAF9] p-6 sm:p-8 md:p-12">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-[#14533C] text-white mb-6">
                  <Check className="w-6 h-6" />
                </div>
                <p className="text-xs font-mono text-[#14533C] mb-2 break-all">
                  Kód rezervace: {confirmedReceipt.id}
                </p>
                <h3 className="font-editorial text-2xl sm:text-3xl md:text-4xl font-medium text-[#111A17] mb-3">
                  {confirmedReceipt.isOnRequest
                    ? 'Požadavek na termín byl odeslán'
                    : 'Váš termín je závazně rezervován'}
                </h3>
                <p className="text-sm text-[#4A5852] leading-relaxed mb-6">
                  {confirmedReceipt.isOnRequest
                    ? 'Vybrali jste den v režimu „Dle domluvy“. Václav nebo Honza vás bude brzy kontaktovat pro potvrzení hodiny.'
                    : 'Těšíme se na vás v našem studiu v obchodním domě Ládví (Střelničná 1660/31, Praha 8).'}
                </p>

                {confirmedReceipt.emailStatus === 'sent' && (
                  <div className="mb-6 p-4 bg-[#EDF4F1] border border-[#14533C]/25 text-xs text-[#111A17] leading-relaxed">
                    Potvrzení rezervace jsme odeslali na váš e-mail{' '}
                    <span className="font-mono font-medium">{confirmedReceipt.clientEmail}</span>{' '}
                    a zároveň na e-mail studia{' '}
                    <span className="font-mono font-medium">{STUDIO_NOTIFICATION_EMAIL}</span>.
                  </div>
                )}

                {confirmedReceipt.emailStatus === 'sent_studio' && (
                  <div className="mb-6 p-4 bg-[#EDF4F1] border border-[#14533C]/25 text-xs text-[#111A17] leading-relaxed">
                    Rezervace byla okamžitě odeslána do studia na{' '}
                    <span className="font-mono font-medium">{STUDIO_NOTIFICATION_EMAIL}</span> a
                    zapsána do kalendáře. Termín si můžete ihned uložit do svého kalendáře tlačítkem
                    níže.
                  </div>
                )}

                {confirmedReceipt.emailStatus === 'needs_activation' && (
                  <div className="mb-6 p-4 bg-[#FFFBEB] border border-[#F59E0B]/40 text-xs text-[#78350F] leading-relaxed">
                    Termín je bezpečně uložen v kalendáři. Pro aktivaci prvního automatického
                    doručování e-mailů ze statického webu stačí jednou potvrdit aktivační odkaz,
                    který právě dorazil do schránky{' '}
                    <span className="font-mono font-medium">{STUDIO_NOTIFICATION_EMAIL}</span>.
                  </div>
                )}

                {confirmedReceipt.emailStatus === 'fallback' && (
                  <div className="mb-6 p-4 bg-[#FFFBEB] border border-[#F59E0B]/40 text-xs text-[#78350F] leading-relaxed space-y-2">
                    <p>
                      Termín je bezpečně uložen v kalendáři studia. Automatická e-mailová brána
                      nyní neodpověděla, takže si potvrzení můžete pro jistotu poslat jedním
                      kliknutím:
                    </p>
                    <a
                      href={buildMailtoFallbackUrl(confirmedReceipt)}
                      className="inline-flex items-center gap-1.5 font-medium text-[#14533C] underline"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Odeslat souhrn na {STUDIO_NOTIFICATION_EMAIL}
                    </a>
                  </div>
                )}

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 py-6 border-y border-[#E1E6E3] text-sm">
                  <div>
                    <dt className="text-xs text-[#4A5852] mb-1">Procedura</dt>
                    <dd className="font-medium text-[#111A17]">{confirmedReceipt.serviceName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#4A5852] mb-1">Masér / Terapeut</dt>
                    <dd className="font-medium text-[#111A17]">{confirmedReceipt.therapistName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#4A5852] mb-1">Datum a čas</dt>
                    <dd className="font-mono tabular-nums font-medium text-[#111A17]">
                      {formatCzechDate(confirmedReceipt.date)} · {confirmedReceipt.time}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#4A5852] mb-1">Délka a cena</dt>
                    <dd className="font-mono tabular-nums font-medium text-[#111A17]">
                      {confirmedReceipt.durationMin} min ·{' '}
                      {confirmedReceipt.priceCzk.toLocaleString('cs-CZ')} Kč
                    </dd>
                  </div>
                </dl>

                <div className="mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() => downloadIcsFile(confirmedReceipt)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 text-sm font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    Přidat do kalendáře (.ics)
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmedReceipt(null)}
                    className="px-5 py-3 sm:py-2.5 text-sm font-medium border border-[#E1E6E3] bg-white text-[#111A17] hover:bg-[#F2F5F3] transition-colors cursor-pointer whitespace-nowrap text-center"
                  >
                    Rezervovat další termín
                  </button>
                </div>

                <p className="mt-6 text-xs text-[#4A5852] leading-relaxed">
                  Potřebujete termín změnit nebo zrušit? Zavolejte prosím předem: Václav{' '}
                  <a href="tel:+420727977073" className="font-mono text-[#14533C] hover:underline">
                    +420 727 977 073
                  </a>{' '}
                  · Honza{' '}
                  <a href="tel:+420728767072" className="font-mono text-[#14533C] hover:underline">
                    +420 728 767 072
                  </a>
                  .
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                {/* LEFT COLUMN: Steps 1, 2, 3 */}
                <div className="lg:col-span-8 space-y-12">
                  {/* STEP 01: Service selection */}
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                      <div>
                        <span className="font-mono text-xs text-[#14533C]">01. Výběr služby</span>
                        <h3 className="font-editorial text-2xl md:text-3xl font-medium text-[#111A17]">
                          Zvolte masáž nebo rehabilitaci
                        </h3>
                      </div>

                      <div className="inline-flex items-center p-1 bg-[#F2F5F3] border border-[#E1E6E3] self-start">
                        {(
                          [
                            ['all', 'Vše'],
                            ['masaze', 'Masáže'],
                            ['rehabilitace', 'Rehabilitace'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setCategoryFilter(val)}
                            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              categoryFilter === val
                                ? 'bg-white text-[#111A17] shadow-xs'
                                : 'text-[#4A5852] hover:text-[#111A17]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {filteredServices.map((svc) => {
                        const isSelected = svc.id === selectedService.id;
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => {
                              setSelectedServiceId(svc.id);
                              if (!svc.therapists.includes(selectedTherapist)) {
                                setSelectedTherapist(svc.therapists[0]);
                              }
                            }}
                            className={`text-left p-5 border transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#14533C] bg-[#EDF4F1]/60'
                                : 'border-[#E1E6E3] bg-white hover:border-[#111A17]/30'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3 mb-2">
                              <span className="text-sm font-semibold text-[#111A17] leading-snug">
                                {svc.shortName}
                              </span>
                              <span className="font-mono tabular-nums text-sm font-medium text-[#14533C] whitespace-nowrap shrink-0">
                                {svc.priceLabel}
                              </span>
                            </div>
                            <p className="text-xs text-[#4A5852] leading-relaxed mb-3">
                              {svc.summary}
                            </p>
                            <div className="flex items-center gap-2 text-[11px] font-mono text-[#4A5852]">
                              <span>{svc.durationMin} min</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {svc.therapists.length === 2
                                  ? 'Václav nebo Honza'
                                  : svc.therapists[0] === 'vaclav'
                                    ? 'Pouze Václav'
                                    : 'Pouze Honza'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* STEP 02: Therapist selection */}
                  <div className="pt-8 border-t border-[#E1E6E3]">
                    <span className="font-mono text-xs text-[#14533C]">02. Terapeut</span>
                    <h3 className="font-editorial text-2xl md:text-3xl font-medium text-[#111A17] mb-5">
                      Vyberte maséra
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {THERAPISTS.map((therapist) => {
                        const supported = selectedService.therapists.includes(therapist.id);
                        const active = effectiveTherapist === therapist.id;
                        return (
                          <button
                            key={therapist.id}
                            type="button"
                            disabled={!supported}
                            onClick={() => setSelectedTherapist(therapist.id)}
                            className={`text-left p-5 border transition-colors flex items-start gap-4 ${
                              !supported
                                ? 'border-[#E1E6E3] bg-[#F8F9F8] opacity-45 cursor-not-allowed'
                                : active
                                  ? 'border-[#14533C] bg-[#EDF4F1]/60 cursor-pointer'
                                  : 'border-[#E1E6E3] bg-white hover:border-[#111A17]/30 cursor-pointer'
                            }`}
                          >
                            <div
                              className={`w-11 h-11 shrink-0 flex items-center justify-center font-editorial text-lg font-semibold border ${
                                active
                                  ? 'bg-[#14533C] text-white border-[#14533C]'
                                  : 'bg-[#F8F9F8] text-[#111A17] border-[#E1E6E3]'
                              }`}
                            >
                              {therapist.monogram}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#111A17]">
                                {therapist.name}
                              </p>
                              <p className="text-xs text-[#4A5852] mt-0.5">{therapist.role}</p>
                              <p className="text-[11px] font-mono text-[#4A5852] mt-2">
                                {supported
                                  ? therapist.phone
                                  : 'Tuto konkrétní metodu provádí druhý specialista'}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* STEP 03: 30-day rolling calendar & hourly slots */}
                  <div className="pt-8 border-t border-[#E1E6E3]">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                      <div>
                        <span className="font-mono text-xs text-[#14533C]">
                          03. Datum a hodina (až 30 dní dopředu)
                        </span>
                        <h3 className="font-editorial text-2xl md:text-3xl font-medium text-[#111A17]">
                          Zvolte volný den a čas
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A5852]">
                        <span>Po–Čt: 09:00–19:00</span>
                        <span aria-hidden="true">·</span>
                        <span>Pá–Ne: Dle domluvy</span>
                      </div>
                    </div>

                    {/* Rolling 30-day Calendar Grids grouped by month */}
                    <div className="space-y-6">
                      {monthBlocks.map((month) => (
                        <div
                          key={month.key}
                          className="border border-[#E1E6E3] bg-[#F8F9F8] p-3 sm:p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                            <h4 className="text-sm font-semibold text-[#111A17]">
                              {month.label}
                            </h4>
                            <span className="text-[11px] font-mono text-[#4A5852]">
                              Terapeut: {selectedTherapistProfile.name}
                            </span>
                          </div>

                          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5 sm:mb-2">
                            {WEEKDAY_HEADER_MON_FIRST.map((dayName) => (
                              <div
                                key={dayName}
                                className="text-center text-[10px] sm:text-[11px] font-mono text-[#4A5852] py-1"
                              >
                                {dayName}
                              </div>
                            ))}
                          </div>

                          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                            {Array.from({ length: month.leadingBlanks }).map((_, idx) => (
                              <div key={`blank-${idx}`} aria-hidden="true" />
                            ))}

                            {month.days.map((day) => {
                              const freeCount = countFreeSlotsForDay(day);
                              const isSelected = day.iso === selectedDate;
                              const isFull = freeCount === 0;
                              return (
                                <button
                                  key={day.iso}
                                  type="button"
                                  disabled={isFull}
                                  aria-label={`${formatCzechDate(day.iso)}${day.isToday ? ' (dnes)' : ''}: ${
                                    isFull
                                      ? 'obsazeno'
                                      : day.isOnRequest
                                        ? 'dle domluvy'
                                        : `${freeCount} volných hodin`
                                  }`}
                                  onClick={() => {
                                    setSelectedDate(day.iso);
                                    setSelectedTime(null);
                                  }}
                                  className={`relative min-h-[48px] sm:min-h-[60px] p-1 sm:p-1.5 border text-center sm:text-left flex flex-col items-center sm:items-stretch justify-between transition-colors ${
                                    isFull
                                      ? 'border-[#E1E6E3]/60 bg-[#F2F4F3] text-[#9AA6A0] cursor-not-allowed'
                                      : isSelected
                                        ? 'border-[#14533C] bg-[#14533C] text-white cursor-pointer'
                                        : day.isOnRequest
                                          ? 'border-[#E1E6E3] bg-white/70 text-[#111A17] hover:border-[#14533C]/50 cursor-pointer'
                                          : 'border-[#E1E6E3] bg-white text-[#111A17] hover:border-[#14533C] cursor-pointer'
                                  }`}
                                >
                                  <div className="flex items-center justify-center sm:justify-between w-full">
                                    <span
                                      className={`font-mono tabular-nums text-xs sm:text-sm font-medium ${
                                        day.isToday
                                          ? isSelected
                                            ? 'underline decoration-white/80 decoration-2 underline-offset-2 sm:no-underline'
                                            : 'underline decoration-[#14533C] decoration-2 underline-offset-2 sm:no-underline'
                                          : ''
                                      }`}
                                    >
                                      {day.dayNum}
                                    </span>
                                    {day.isToday && (
                                      <span
                                        className={`hidden sm:inline text-[9px] font-mono ${
                                          isSelected ? 'text-white/80' : 'text-[#14533C]'
                                        }`}
                                      >
                                        Dnes
                                      </span>
                                    )}
                                  </div>
                                  <span
                                    className={`text-[9px] sm:text-[10px] font-mono tabular-nums leading-none max-w-full truncate ${
                                      isFull
                                        ? 'text-[#9AA6A0]'
                                        : isSelected
                                          ? 'text-white/85'
                                          : day.isOnRequest
                                            ? 'text-[#8A5A12]'
                                            : 'text-[#4A5852]'
                                    }`}
                                  >
                                    <span className="sm:hidden">
                                      {isFull
                                        ? 'Plno'
                                        : day.isOnRequest
                                          ? 'Doml.'
                                          : `${freeCount}×`}
                                    </span>
                                    <span className="hidden sm:inline">
                                      {isFull
                                        ? 'Plno'
                                        : day.isOnRequest
                                          ? 'Domluva'
                                          : `${freeCount} vol.`}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Hourly time slots for selected date */}
                    <div className="mt-6 p-4 sm:p-6 border border-[#E1E6E3] bg-white">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#14533C] shrink-0" />
                          <h4 className="text-sm font-semibold text-[#111A17]">
                            Dostupné hodiny pro {formatCzechDate(selectedDate)}
                          </h4>
                        </div>
                        <span className="text-xs text-[#4A5852]">
                          {selectedDayInfo.isOnRequest
                            ? 'Režim dle domluvy · požadavek potvrdí masér'
                            : 'Běžná provozní doba · okamžité potvrzení'}
                        </span>
                      </div>

                      {slotsLoading ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-2.5">
                          {REGULAR_HOURS.map((h) => (
                            <div
                              key={h}
                              className="h-12 bg-[#F2F5F3] animate-pulse border border-[#E1E6E3]"
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-2.5">
                          {availableHoursForDay.map((slot) => {
                            const active = selectedTime === slot.time;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={slot.disabled}
                                onClick={() => setSelectedTime(slot.time)}
                                className={`py-3 px-3 border text-center transition-colors ${
                                  slot.disabled
                                    ? 'border-[#E1E6E3] bg-[#F8F9F8] text-[#9AA6A0] line-through cursor-not-allowed'
                                    : active
                                      ? 'border-[#14533C] bg-[#14533C] text-white cursor-pointer'
                                      : 'border-[#E1E6E3] bg-white text-[#111A17] hover:border-[#14533C] cursor-pointer'
                                }`}
                              >
                                <span className="block font-mono tabular-nums text-sm font-medium">
                                  {slot.time}
                                </span>
                                <span
                                  className={`block text-[10px] mt-0.5 ${
                                    slot.disabled
                                      ? 'text-[#9AA6A0] no-underline'
                                      : active
                                        ? 'text-white/80'
                                        : 'text-[#4A5852]'
                                  }`}
                                >
                                  {slot.disabled ? slot.reason : `${selectedService.durationMin} min`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: Sticky Booking Summary & Simple Direct Form (No Login) */}
                <div className="lg:col-span-4 lg:sticky lg:top-24">
                  <div className="border border-[#111A17]/15 bg-[#F8F9F8] p-5 sm:p-7">
                    <span className="font-mono text-xs text-[#14533C]">
                      04. Souhrn a odeslání rezervace
                    </span>
                    <h3 className="font-editorial text-2xl font-medium text-[#111A17] mt-1 mb-5">
                      Vaše rezervace
                    </h3>

                    <dl className="space-y-3 pb-5 border-b border-[#E1E6E3] text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#4A5852] shrink-0">Služba</dt>
                        <dd className="font-medium text-[#111A17] text-right min-w-0">
                          {selectedService.shortName}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#4A5852] shrink-0">Terapeut</dt>
                        <dd className="font-medium text-[#111A17] text-right min-w-0">
                          {selectedTherapistProfile.name}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#4A5852] shrink-0">Datum</dt>
                        <dd className="font-mono tabular-nums text-[#111A17] text-right">
                          {formatCzechDate(selectedDate)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#4A5852] shrink-0">Hodina</dt>
                        <dd className="font-mono tabular-nums font-medium text-[#111A17] text-right">
                          {selectedTime
                            ? `${selectedTime} (${selectedService.durationMin} min)`
                            : 'Vyberte v kalendáři'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 pt-3 border-t border-[#E1E6E3]">
                        <dt className="font-medium text-[#111A17] shrink-0">Cena na místě</dt>
                        <dd className="font-mono tabular-nums text-lg font-semibold text-[#14533C] text-right">
                          {selectedService.priceLabel}
                        </dd>
                      </div>
                    </dl>

                    <form onSubmit={(e) => void handleSubmitBooking(e)} className="pt-6 space-y-4">
                      {/* Anti-spam honeypot field (hidden from human visitors) */}
                      <div className="hidden" aria-hidden="true">
                        <label htmlFor="booking-website">Web</label>
                        <input
                          id="booking-website"
                          type="text"
                          tabIndex={-1}
                          autoComplete="off"
                          value={honeypotWebsite}
                          onChange={(e) => setHoneypotWebsite(e.target.value)}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="booking-name"
                          className="block text-xs font-medium text-[#111A17] mb-1.5"
                        >
                          Jméno a příjmení *
                        </label>
                        <input
                          id="booking-name"
                          type="text"
                          required
                          autoComplete="name"
                          minLength={BOOKING_VALIDATION.clientNameMin}
                          maxLength={BOOKING_VALIDATION.clientNameMax}
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="Např. Jan Novák"
                          className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-white border border-[#D4DCD7] focus:border-[#14533C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="booking-phone"
                          className="block text-xs font-medium text-[#111A17] mb-1.5"
                        >
                          Telefonní číslo *
                        </label>
                        <input
                          id="booking-phone"
                          type="tel"
                          required
                          autoComplete="tel"
                          minLength={BOOKING_VALIDATION.clientPhoneMin}
                          maxLength={BOOKING_VALIDATION.clientPhoneMax}
                          value={clientPhone}
                          onChange={(e) => setClientPhone(e.target.value)}
                          placeholder="+420 777 123 456"
                          className="w-full px-3.5 py-2.5 text-base sm:text-sm font-mono bg-white border border-[#D4DCD7] focus:border-[#14533C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="booking-email"
                          className="block text-xs font-medium text-[#111A17] mb-1.5"
                        >
                          Váš e-mail (pro potvrzení termínu) *
                        </label>
                        <input
                          id="booking-email"
                          type="email"
                          required
                          autoComplete="email"
                          minLength={BOOKING_VALIDATION.clientEmailMin}
                          maxLength={BOOKING_VALIDATION.clientEmailMax}
                          value={clientEmail}
                          onChange={(e) => setClientEmail(e.target.value)}
                          placeholder="vas@email.cz"
                          className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-white border border-[#D4DCD7] focus:border-[#14533C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="booking-note"
                          className="block text-xs font-medium text-[#111A17] mb-1.5"
                        >
                          Poznámka ke zdravotnímu stavu (volitelné)
                        </label>
                        <textarea
                          id="booking-note"
                          rows={2}
                          maxLength={BOOKING_VALIDATION.noteMax}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Např. bolest beder, ztuhlá šíje…"
                          className="w-full px-3.5 py-2 text-base sm:text-sm bg-white border border-[#D4DCD7] focus:border-[#14533C] focus:outline-none resize-none"
                        />
                      </div>

                      {formError && (
                        <div
                          role="alert"
                          className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
                        >
                          {formError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting || !selectedTime}
                        className="w-full py-3.5 px-5 text-sm font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {submitting
                          ? submitStepLabel
                          : !selectedTime
                            ? 'Nejprve vyberte hodinu'
                            : selectedDayInfo.isOnRequest
                              ? 'Odeslat požadavek na termín'
                              : 'Odeslat rezervaci'}
                      </button>

                      <p className="text-[11px] text-[#4A5852] leading-relaxed">
                        Termín odešleme na váš e-mail i na{' '}
                        <span className="font-mono">{STUDIO_NOTIFICATION_EMAIL}</span>. Platba
                        probíhá až na místě ve studiu.
                      </p>
                    </form>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LOCAL SAVED RESERVATIONS (From this browser, no login needed) */}
        {activeTab === 'mine' && (
          <div className="pt-10">
            {localBookings.length === 0 ? (
              <div className="max-w-lg mx-auto text-center py-12 px-6 border border-[#E1E6E3] bg-[#F8F9F8]">
                <Calendar className="w-8 h-8 text-[#4A5852] mx-auto mb-4" />
                <h3 className="font-editorial text-3xl font-medium text-[#111A17] mb-2">
                  Zatím jste neodeslali žádnou rezervaci
                </h3>
                <p className="text-sm text-[#4A5852] mb-6">
                  Vyberte si volnou hodinu v kalendáři na následujících 30 dní.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('new')}
                  className="px-6 py-3 text-sm font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors cursor-pointer"
                >
                  Vybrat termín
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {localBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="p-5 sm:p-6 border border-[#E1E6E3] bg-[#F8F9F8] flex flex-col md:flex-row md:items-center justify-between gap-5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A5852]">
                        <span
                          className={
                            booking.isOnRequest
                              ? 'text-[#8A5A12] font-medium'
                              : 'text-[#14533C] font-medium'
                          }
                        >
                          {booking.isOnRequest
                            ? 'Odeslán požadavek (dle domluvy)'
                            : 'Rezervováno'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatCzechDate(booking.date)} v {booking.time}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Masér: {booking.therapistName}</span>
                      </div>
                      <h4 className="font-editorial text-2xl font-medium text-[#111A17]">
                        {booking.serviceName}
                      </h4>
                      <p className="text-xs font-mono tabular-nums text-[#4A5852]">
                        {booking.durationMin} min · {booking.priceCzk.toLocaleString('cs-CZ')} Kč ·
                        Kód: {booking.id}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadIcsFile(booking)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-medium border border-[#E1E6E3] bg-white text-[#111A17] hover:bg-[#EDF4F1] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Kalendář (.ics)
                      </button>
                      <a
                        href={
                          booking.therapistName === 'Václav'
                            ? 'tel:+420727977073'
                            : 'tel:+420728767072'
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-medium border border-[#E1E6E3] bg-white text-[#14533C] hover:bg-[#EDF4F1] transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Zavolat masérovi
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
