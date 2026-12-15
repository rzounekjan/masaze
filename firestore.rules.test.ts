/**
 * Security Rules Specification Verification Tests (Dirty Dozen)
 * Run against Firebase Emulator Suite to verify all 12 adversarial payloads are rejected.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'PII direct read on bookings is blocked',
    operation: 'get',
    path: 'bookings/bk_test_001',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'PII collection listing/scraping on bookings is blocked',
    operation: 'list',
    path: 'bookings',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Slot deletion vandalism is blocked',
    operation: 'delete',
    path: 'bookedSlots/2026-12-20_1000_vaclav',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Slot overwrite/update is blocked',
    operation: 'update',
    path: 'bookedSlots/2026-12-20_1000_vaclav',
    payload: { status: 'free' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Booking tampering update is blocked',
    operation: 'update',
    path: 'bookings/bk_test_001',
    payload: { status: 'cancelled' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphaned bookedSlot without paired booking is blocked',
    operation: 'create',
    path: 'bookedSlots/2026-12-20_1000_vaclav',
    payload: {
      date: '2026-12-20',
      time: '10:00',
      therapist: 'vaclav',
      serviceId: 'uvolnujici-60',
      durationMin: 60,
      status: 'booked',
      bookingId: 'bk_missing',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned booking without paired bookedSlot is blocked',
    operation: 'create',
    path: 'bookings/bk_orphan',
    payload: {
      slotId: '2026-12-20_1100_vaclav',
      serviceId: 'uvolnujici-60',
      serviceName: 'Uvolňující masáž 60 min.',
      priceCzk: 800,
      durationMin: 60,
      therapist: 'vaclav',
      therapistName: 'Václav',
      date: '2026-12-20',
      time: '11:00',
      isOnRequest: false,
      status: 'confirmed',
      clientName: 'Jan Novák',
      clientEmail: 'jan@example.cz',
      clientPhone: '+420 777 123 456',
      note: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Shadow field injection is blocked by hasOnly',
    operation: 'create',
    path: 'bookings/bk_shadow',
    payload: {
      slotId: '2026-12-20_1200_vaclav',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID poisoning with oversized/invalid characters is blocked',
    operation: 'create',
    path: 'bookings/invalid$id!'.repeat(20),
    payload: {},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Price manipulation outside [250..5000] is blocked',
    operation: 'create',
    path: 'bookings/bk_price',
    payload: { priceCzk: 0, durationMin: 999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Backdated client timestamp is blocked',
    operation: 'create',
    path: 'bookings/bk_time',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'State mismatch (isOnRequest=true with status=confirmed) is blocked',
    operation: 'create',
    path: 'bookings/bk_state',
    payload: { isOnRequest: true, status: 'confirmed' },
    expected: 'PERMISSION_DENIED',
  },
];
