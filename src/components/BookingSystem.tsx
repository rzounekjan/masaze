import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  Calendar,
  Check,
  Clock,
  Download,
  LogIn,
  LogOut,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  isBootstrappedAdmin,
  OperationType,
  signInWithGooglePopup,
  signOutUser,
} from '../lib/firebase';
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
  ownerUid: string;
}

interface BookingDoc {
  id: string;
  slotId: string;
  ownerUid: string;
  serviceId: string;
  serviceName: string;
  priceCzk: number;
  durationMin: number;
  therapist: TherapistId;
  therapistName: string;
  date: string;
  time: string;
  isOnRequest: boolean;
  status: 'confirmed' | 'pending_request' | 'completed' | 'cancelled';
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  note: string;
  createdAt?: Timestamp | null;
}

interface BookingSystemProps {
  preselectedServiceId: string | null;
  preselectedTherapistId: TherapistId | null;
  onClearPreselection?: () => void;
}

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

const STATUS_LABELS: Record<BookingDoc['status'], { label: string; style: string }> = {
  confirmed: {
    label: 'Potvrzeno',
    style: 'text-[#14533C] font-medium',
  },
  pending_request: {
    label: 'Čeká na potvrzení (dle domluvy)',
    style: 'text-[#8A5A12] font-medium',
  },
  completed: {
    label: 'Dokončeno',
    style: 'text-[#4A5852] font-medium',
  },
  cancelled: {
    label: 'Zrušeno',
    style: 'text-[#9B2C2C] font-medium',
  },
};

export function BookingSystem({
  preselectedServiceId,
  preselectedTherapistId,
  onClearPreselection,
}: BookingSystemProps) {
  const [activeTab, setActiveTab] = useState<'new' | 'mine' | 'admin'>('new');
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

  // Default to first regular weekday if possible, otherwise today
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const firstRegular = calendarDays.find((d) => !d.isOnRequest && !d.isToday);
    return firstRegular ? firstRegular.iso : calendarDays[0].iso;
  });
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  // Auth & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Client form state
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [quotaError, setQuotaError] = useState(false);

  // Live Firestore collections
  const [bookedSlots, setBookedSlots] = useState<BookedSlotDoc[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [myBookings, setMyBookings] = useState<BookingDoc[]>([]);
  const [adminBookings, setAdminBookings] = useState<BookingDoc[]>([]);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Confirmed receipt state
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    id: string;
    serviceName: string;
    therapistName: string;
    date: string;
    time: string;
    durationMin: number;
    priceCzk: number;
    isOnRequest: boolean;
    emailSent?: boolean;
  } | null>(null);

  const [adminEmailStatus, setAdminEmailStatus] = useState<{
    configured: boolean;
    studioEmail: string;
  } | null>(null);

  const sendBookingNotification = async (
    currentUser: User,
    payload: {
      eventType: 'created' | 'cancelled';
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
    }
  ): Promise<{ sent: boolean; configured: boolean }> => {
    try {
      const idToken = await currentUser.getIdToken();
      const response = await fetch('/api/bookings/notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) return { sent: false, configured: false };
      const data = (await response.json()) as {
        sent?: boolean;
        configured?: boolean;
      };
      return {
        sent: Boolean(data.sent),
        configured: Boolean(data.configured),
      };
    } catch {
      return { sent: false, configured: false };
    }
  };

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

  // Auth subscription & admin check
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser) {
        setClientName((prev) => prev || currentUser.displayName || '');
        setClientEmail((prev) => prev || currentUser.email || '');

        if (isBootstrappedAdmin(currentUser)) {
          setIsAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
            setIsAdmin(adminSnap.exists());
          } catch {
            setIsAdmin(false);
          }
        }
      } else {
        setIsAdmin(false);
        setMyBookings([]);
        setAdminBookings([]);
      }
    });
    return unsub;
  }, []);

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
          // Logged with structured FirestoreErrorInfo
        }
      }
    );

    return unsub;
  }, [todayIso]);

  // Subscribe to authenticated user's own bookings
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    const bookingsPath = 'bookings';
    const mineQuery = query(
      collection(db, bookingsPath),
      where('ownerUid', '==', uid),
      orderBy('date', 'asc'),
      limit(50)
    );

    const unsub = onSnapshot(
      mineQuery,
      (snap) => {
        const items: BookingDoc[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BookingDoc, 'id'>),
        }));
        items.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
        setMyBookings(items);
      },
      (err) => {
        if (err.message.toLowerCase().includes('quota exceeded')) {
          setQuotaError(true);
          return;
        }
        try {
          handleFirestoreError(err, OperationType.LIST, bookingsPath);
        } catch {
          // Structured error logged
        }
      }
    );

    return unsub;
  }, [authReady, uid]);

  // Subscribe to all upcoming studio bookings for verified admins only
  useEffect(() => {
    if (!authReady || !uid || !isAdmin || activeTab !== 'admin') return;
    const bookingsPath = 'bookings';
    const allQuery = query(
      collection(db, bookingsPath),
      where('date', '>=', todayIso),
      orderBy('date', 'asc'),
      limit(100)
    );

    const unsub = onSnapshot(
      allQuery,
      (snap) => {
        const items: BookingDoc[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BookingDoc, 'id'>),
        }));
        items.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
        setAdminBookings(items);
      },
      (err) => {
        if (err.message.toLowerCase().includes('quota exceeded')) {
          setQuotaError(true);
          return;
        }
        try {
          handleFirestoreError(err, OperationType.LIST, bookingsPath);
        } catch {
          // Structured error logged
        }
      }
    );

    return unsub;
  }, [authReady, uid, isAdmin, activeTab, todayIso]);

  // Check whether server email notifications are configured (admin tab only)
  useEffect(() => {
    if (!authReady || !user || !isAdmin || activeTab !== 'admin') return;
    let cancelled = false;
    void (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/bookings/email-status', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          configured: boolean;
          studioEmail: string;
        };
        if (!cancelled) setAdminEmailStatus(data);
      } catch {
        // Ignore network error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isAdmin, activeTab]);

  const selectedService: StudioService = useMemo(
    () =>
      STUDIO_SERVICES.find((s) => s.id === selectedServiceId) || STUDIO_SERVICES[1],
    [selectedServiceId]
  );

  // Ensure therapist stays compatible with chosen service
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

  // Clear selectedTime if it becomes booked or unavailable when date/therapist changes
  useEffect(() => {
    if (!selectedTime) return;
    const match = availableHoursForDay.find((h) => h.time === selectedTime);
    if (!match || match.disabled) {
      setSelectedTime(null);
    }
  }, [availableHoursForDay, selectedTime]);

  // Group 31 calendar days by month with proper Mon-Sun column offset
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

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setAuthBusy(true);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setFormError('Přihlášení přes Google se nezdařilo. Zkuste to prosím znovu.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!user) {
      setFormError('Pro potvrzení rezervace se prosím nejprve přihlaste přes Google.');
      return;
    }

    if (!user.emailVerified) {
      setFormError('Váš účet nemá ověřenou e-mailovou adresu.');
      return;
    }

    if (!selectedTime) {
      setFormError('Vyberte prosím konkrétní hodinu z volných termínů.');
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
      !trimmedEmail.includes('@')
    ) {
      setFormError('Zadejte prosím platnou e-mailovou adresu.');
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
    try {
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
        ownerUid: user.uid,
        createdAt: ts,
        updatedAt: ts,
      });

      batch.set(bookingRef, {
        slotId,
        ownerUid: user.uid,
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

      await batch.commit();

      const emailResult = await sendBookingNotification(user, {
        eventType: 'created',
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
      });

      setConfirmedReceipt({
        id: bookingId,
        serviceName: selectedService.name,
        therapistName: selectedTherapistProfile.name,
        date: selectedDate,
        time: selectedTime,
        durationMin: selectedService.durationMin,
        priceCzk: selectedService.priceCzk,
        isOnRequest: selectedDayInfo.isOnRequest,
        emailSent: emailResult.sent,
      });
      setSelectedTime(null);
      setNote('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('quota exceeded')) {
        setQuotaError(true);
      } else if (msg.toLowerCase().includes('permission')) {
        setFormError(
          'Tento termín si mezitím rezervoval jiný klient nebo nebyla splněna oprávnění. Vyberte prosím jinou hodinu.'
        );
        try {
          handleFirestoreError(err, OperationType.WRITE, `bookings/${bookingId}`);
        } catch {
          // Structured error logged
        }
      } else {
        setFormError(
          'Rezervaci se nepodařilo odeslat. Zkontrolujte připojení a zkuste to znovu.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (booking: BookingDoc) => {
    if (!user) return;
    setActionBusyId(booking.id);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'bookings', booking.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'bookedSlots', booking.slotId));
      await batch.commit();

      void sendBookingNotification(user, {
        eventType: 'cancelled',
        bookingId: booking.id,
        serviceName: booking.serviceName,
        therapistName: booking.therapistName,
        date: booking.date,
        time: booking.time,
        durationMin: booking.durationMin,
        priceCzk: booking.priceCzk,
        isOnRequest: booking.isOnRequest,
        clientName: booking.clientName,
        clientEmail: booking.clientEmail,
        clientPhone: booking.clientPhone,
        note: booking.note,
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${booking.id}`);
      } catch {
        setFormError('Rezervaci se nepodařilo zrušit. Zkuste to prosím znovu.');
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleAdminStatusChange = async (
    booking: BookingDoc,
    nextStatus: 'confirmed' | 'completed'
  ) => {
    if (!user || !isAdmin) return;
    setActionBusyId(booking.id);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'bookings', booking.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${booking.id}`);
      } catch {
        setFormError('Stav rezervace se nepodařilo upravit.');
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const activeMyBookingsCount = myBookings.filter(
    (b) => b.status === 'confirmed' || b.status === 'pending_request'
  ).length;

  return (
    <section id="rezervace" className="py-20 md:py-28 bg-white border-y border-[#E1E6E3]">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8">
        {/* Section header + segmented mode controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-[#E1E6E3]">
          <div className="max-w-2xl">
            <p className="text-xs font-mono text-[#14533C] mb-3">
              Online kalendář · 30 dní dopředu · Okamžité obsazení termínu
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#111A17] mb-3">
              Rezervace masáží a rehabilitací
            </h2>
            <p className="text-sm md:text-base text-[#4A5852] leading-relaxed">
              Zvolte si terapii, maséra a přesnou hodinu až měsíc dopředu. Běžná provozní doba je
              Po–Čt 09:00–19:00; termíny v pátek a o víkendu rezervujte jako požadavek dle domluvy.
            </p>
          </div>

          <div className="w-full lg:w-auto flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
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
                Moje rezervace{activeMyBookingsCount > 0 ? ` (${activeMyBookingsCount})` : ''}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'admin'}
                  onClick={() => setActiveTab('admin')}
                  className={`flex-1 sm:flex-initial text-center px-3 sm:px-4 py-2.5 sm:py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'admin'
                      ? 'bg-[#14533C] text-white'
                      : 'text-[#14533C] hover:bg-[#EDF4F1]'
                  }`}
                >
                  Správa studia
                </button>
              )}
            </div>

            {authReady && user && (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-medium text-[#4A5852] hover:text-[#111A17] border border-[#E1E6E3] bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Odhlásit ({user.displayName?.split(' ')[0] || 'Účet'})
              </button>
            )}
          </div>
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
                    ? 'Požadavek na termín byl přijat'
                    : 'Váš termín je závazně rezervován'}
                </h3>
                <p className="text-sm text-[#4A5852] leading-relaxed mb-8">
                  {confirmedReceipt.isOnRequest
                    ? 'Vybrali jste den v režimu „Dle domluvy“. Václav nebo Honza vás bude brzy kontaktovat pro finální potvrzení hodiny.'
                    : 'Těšíme se na vás v našem studiu v obchodním domě Ládví (Střelničná 1660/31, Praha 8). Svou rezervaci kdykoli uvidíte v záložce Moje rezervace.'}
                  {confirmedReceipt.emailSent &&
                    ' Potvrzení jsme právě odeslali na váš e-mail a upozornění do studia.'}
                </p>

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
                    onClick={() => {
                      setConfirmedReceipt(null);
                      setActiveTab('mine');
                    }}
                    className="px-5 py-3 sm:py-2.5 text-sm font-medium border border-[#E1E6E3] bg-white text-[#111A17] hover:bg-[#F2F5F3] transition-colors cursor-pointer whitespace-nowrap text-center"
                  >
                    Zobrazit moje rezervace
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmedReceipt(null)}
                    className="px-4 py-3 sm:py-2.5 text-sm font-medium text-[#4A5852] hover:text-[#111A17] transition-colors cursor-pointer whitespace-nowrap text-center"
                  >
                    Rezervovat další termín
                  </button>
                </div>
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

                {/* RIGHT COLUMN: Sticky Booking Summary & Checkout Form */}
                <div className="lg:col-span-4 lg:sticky lg:top-24">
                  <div className="border border-[#111A17]/15 bg-[#F8F9F8] p-5 sm:p-7">
                    <span className="font-mono text-xs text-[#14533C]">
                      04. Souhrn a potvrzení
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
                          {selectedTime ? `${selectedTime} (${selectedService.durationMin} min)` : 'Vyberte v kalendáři'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 pt-3 border-t border-[#E1E6E3]">
                        <dt className="font-medium text-[#111A17] shrink-0">Cena na místě</dt>
                        <dd className="font-mono tabular-nums text-lg font-semibold text-[#14533C] text-right">
                          {selectedService.priceLabel}
                        </dd>
                      </div>
                    </dl>

                    {!authReady ? (
                      <div className="py-8 text-center text-xs text-[#4A5852]">
                        Načítání stavu účtu…
                      </div>
                    ) : !user ? (
                      <div className="pt-6">
                        <p className="text-xs text-[#4A5852] leading-relaxed mb-4">
                          Pro zabezpečené uložení termínu a možnost rezervaci kdykoli upravit nebo
                          zrušit se přihlaste jedním kliknutím přes Google.
                        </p>
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => void handleGoogleSignIn()}
                          className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-medium bg-[#111A17] text-white hover:bg-[#14533C] transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          <LogIn className="w-4 h-4" />
                          {authBusy ? 'Přihlašuji…' : 'Přihlásit přes Google a rezervovat'}
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={(e) => void handleSubmitBooking(e)} className="pt-6 space-y-4">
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
                            E-mail *
                          </label>
                          <input
                            id="booking-email"
                            type="email"
                            required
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
                            ? 'Ukládám rezervaci…'
                            : !selectedTime
                              ? 'Nejprve vyberte hodinu'
                              : selectedDayInfo.isOnRequest
                                ? 'Odeslat požadavek na termín'
                                : 'Závazně rezervovat termín'}
                        </button>

                        <p className="text-[11px] text-[#4A5852] leading-relaxed">
                          Platba probíhá až po terapii ve studiu. Bezplatné zrušení možné kdykoli v
                          záložce Moje rezervace.
                        </p>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MY RESERVATIONS */}
        {activeTab === 'mine' && (
          <div className="pt-10">
            {!user ? (
              <div className="max-w-lg mx-auto text-center py-12 px-6 border border-[#E1E6E3] bg-[#F8F9F8]">
                <UserIcon className="w-8 h-8 text-[#14533C] mx-auto mb-4" />
                <h3 className="font-editorial text-3xl font-medium text-[#111A17] mb-2">
                  Přehled vašich rezervací
                </h3>
                <p className="text-sm text-[#4A5852] mb-6">
                  Přihlaste se přes Google pro zobrazení vašich objednaných masáží, stažení do
                  kalendáře nebo zrušení termínu.
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleGoogleSignIn()}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Přihlásit se přes Google
                </button>
              </div>
            ) : myBookings.length === 0 ? (
              <div className="max-w-lg mx-auto text-center py-12 px-6 border border-[#E1E6E3] bg-[#F8F9F8]">
                <Calendar className="w-8 h-8 text-[#4A5852] mx-auto mb-4" />
                <h3 className="font-editorial text-3xl font-medium text-[#111A17] mb-2">
                  Zatím nemáte žádnou rezervaci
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
                {myBookings.map((booking) => {
                  const statusMeta = STATUS_LABELS[booking.status];
                  const canCancel =
                    booking.status === 'confirmed' || booking.status === 'pending_request';
                  return (
                    <div
                      key={booking.id}
                      className="p-6 border border-[#E1E6E3] bg-[#F8F9F8] flex flex-col md:flex-row md:items-center justify-between gap-6"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A5852]">
                          <span className={statusMeta.style}>{statusMeta.label}</span>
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
                          {booking.durationMin} min · {booking.priceCzk.toLocaleString('cs-CZ')} Kč
                          {booking.note ? ` · Poznámka: ${booking.note}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => downloadIcsFile(booking)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#E1E6E3] bg-white text-[#111A17] hover:bg-[#EDF4F1] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Kalendář (.ics)
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            disabled={actionBusyId === booking.id}
                            onClick={() => void handleCancelBooking(booking)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#E5C6C6] bg-white text-[#9B2C2C] hover:bg-[#FEF2F2] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" />
                            {actionBusyId === booking.id ? 'Ruším…' : 'Zrušit termín'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: STUDIO ADMIN MANAGEMENT (Only visible to verified admin) */}
        {activeTab === 'admin' && isAdmin && (
          <div className="pt-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#14533C]" />
                <h3 className="font-editorial text-2xl md:text-3xl font-medium text-[#111A17]">
                  Nadcházející rezervace studia ({adminBookings.length})
                </h3>
              </div>
              {adminEmailStatus && (
                <p className="text-xs text-[#4A5852]">
                  {adminEmailStatus.configured
                    ? `Automatické e-maily jsou aktivní (${adminEmailStatus.studioEmail})`
                    : `Pro aktivaci e-mailů na ${adminEmailStatus.studioEmail} nastavte v AI Studio Secrets proměnné SMTP_USER a SMTP_PASS (nebo RESEND_API_KEY).`}
                </p>
              )}
            </div>

            {adminBookings.length === 0 ? (
              <div className="p-10 border border-[#E1E6E3] bg-[#F8F9F8] text-center text-sm text-[#4A5852]">
                V kalendáři od dnešního dne zatím nejsou žádné rezervace.
              </div>
            ) : (
              <>
                {/* Mobile Card Layout for Admin Bookings */}
                <div className="md:hidden space-y-3">
                  {adminBookings.map((b) => {
                    const st = STATUS_LABELS[b.status];
                    return (
                      <div
                        key={b.id}
                        className="p-4 border border-[#E1E6E3] bg-white space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono tabular-nums font-medium text-[#111A17]">
                            {formatCzechDate(b.date)} · {b.time} ({b.durationMin} min)
                          </span>
                          <span className={st.style}>{st.label}</span>
                        </div>

                        <div>
                          <p className="font-medium text-sm text-[#111A17]">{b.serviceName}</p>
                          <p className="text-xs font-mono tabular-nums text-[#4A5852] mt-0.5">
                            Terapeut: {b.therapistName} · {b.priceCzk.toLocaleString('cs-CZ')} Kč
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-[#E1E6E3] text-xs space-y-0.5">
                          <p className="font-medium text-[#111A17]">{b.clientName}</p>
                          <p className="font-mono text-[#4A5852]">{b.clientPhone}</p>
                          <p className="text-[#4A5852] break-all">{b.clientEmail}</p>
                          {b.note && (
                            <p className="italic text-[#4A5852] pt-1">„{b.note}“</p>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-[#E1E6E3] flex flex-wrap items-center gap-2">
                          {b.status === 'pending_request' && (
                            <button
                              type="button"
                              disabled={actionBusyId === b.id}
                              onClick={() => void handleAdminStatusChange(b, 'confirmed')}
                              className="px-3.5 py-2 text-xs font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] cursor-pointer"
                            >
                              Potvrdit
                            </button>
                          )}
                          {b.status === 'confirmed' && (
                            <button
                              type="button"
                              disabled={actionBusyId === b.id}
                              onClick={() => void handleAdminStatusChange(b, 'completed')}
                              className="px-3.5 py-2 text-xs font-medium border border-[#E1E6E3] text-[#111A17] hover:bg-[#F2F5F3] cursor-pointer"
                            >
                              Dokončeno
                            </button>
                          )}
                          {(b.status === 'confirmed' || b.status === 'pending_request') && (
                            <button
                              type="button"
                              disabled={actionBusyId === b.id}
                              onClick={() => void handleCancelBooking(b)}
                              className="px-3.5 py-2 text-xs font-medium border border-[#E5C6C6] text-[#9B2C2C] hover:bg-[#FEF2F2] cursor-pointer"
                            >
                              Zrušit
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table Layout for Admin Bookings */}
                <div className="hidden md:block overflow-x-auto border border-[#E1E6E3]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F2F5F3] border-b border-[#E1E6E3] text-xs font-mono text-[#4A5852]">
                        <th className="py-3.5 px-4 font-medium">Datum & čas</th>
                        <th className="py-3.5 px-4 font-medium">Terapeut</th>
                        <th className="py-3.5 px-4 font-medium">Služba</th>
                        <th className="py-3.5 px-4 font-medium">Klient & kontakt</th>
                        <th className="py-3.5 px-4 font-medium">Stav</th>
                        <th className="py-3.5 px-4 font-medium text-right">Akce</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E1E6E3] bg-white">
                      {adminBookings.map((b) => {
                        const st = STATUS_LABELS[b.status];
                        return (
                          <tr key={b.id} className="hover:bg-[#F8F9F8]">
                            <td className="py-4 px-4 font-mono tabular-nums whitespace-nowrap">
                              <div className="font-medium text-[#111A17]">{formatCzechDate(b.date)}</div>
                              <div className="text-xs text-[#4A5852]">{b.time} ({b.durationMin} min)</div>
                            </td>
                            <td className="py-4 px-4 whitespace-nowrap font-medium text-[#111A17]">
                              {b.therapistName}
                            </td>
                            <td className="py-4 px-4">
                              <div className="font-medium text-[#111A17]">{b.serviceName}</div>
                              <div className="text-xs font-mono tabular-nums text-[#4A5852]">
                                {b.priceCzk.toLocaleString('cs-CZ')} Kč
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="font-medium text-[#111A17]">{b.clientName}</div>
                              <div className="text-xs font-mono text-[#4A5852]">{b.clientPhone}</div>
                              <div className="text-xs text-[#4A5852]">{b.clientEmail}</div>
                              {b.note && (
                                <div className="text-xs italic text-[#4A5852] mt-1">„{b.note}“</div>
                              )}
                            </td>
                            <td className="py-4 px-4 whitespace-nowrap text-xs">
                              <span className={st.style}>{st.label}</span>
                            </td>
                            <td className="py-4 px-4 text-right whitespace-nowrap space-x-2">
                              {b.status === 'pending_request' && (
                                <button
                                  type="button"
                                  disabled={actionBusyId === b.id}
                                  onClick={() => void handleAdminStatusChange(b, 'confirmed')}
                                  className="px-3 py-1.5 text-xs font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] cursor-pointer"
                                >
                                  Potvrdit
                                </button>
                              )}
                              {b.status === 'confirmed' && (
                                <button
                                  type="button"
                                  disabled={actionBusyId === b.id}
                                  onClick={() => void handleAdminStatusChange(b, 'completed')}
                                  className="px-3 py-1.5 text-xs font-medium border border-[#E1E6E3] text-[#111A17] hover:bg-[#F2F5F3] cursor-pointer"
                                >
                                  Dokončeno
                                </button>
                              )}
                              {(b.status === 'confirmed' || b.status === 'pending_request') && (
                                <button
                                  type="button"
                                  disabled={actionBusyId === b.id}
                                  onClick={() => void handleCancelBooking(b)}
                                  className="px-3 py-1.5 text-xs font-medium text-[#9B2C2C] hover:underline cursor-pointer"
                                >
                                  Zrušit
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
