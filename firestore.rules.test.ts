/**
 * Security test specification verifying the 12 Dirty Dozen adversarial payloads
 * against firestore.rules invariants for Masaze na Ladvi.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: 'bookings' | 'bookedSlots' | 'admins';
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  expectedResult: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
  reason: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Create',
    collection: 'bookings',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { ownerUid: 'victim_uid', status: 'confirmed' },
    reason: 'isValidBooking rejects ownerUid !== request.auth.uid',
  },
  {
    id: 2,
    name: 'Shadow Field Injection',
    collection: 'bookings',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { isAdmin: true, freeSession: true },
    reason: 'keys().hasOnly(...) blocks undeclared fields',
  },
  {
    id: 3,
    name: 'Unverified Email Admin Spoof',
    collection: 'bookings',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    payload: { email: 'rzounekjan@gmail.com', email_verified: false },
    reason: 'isAdmin() strictly requires request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'PII Blanket Read Attack',
    collection: 'bookings',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    payload: { requesterUid: 'other_user', targetOwnerUid: 'victim_uid' },
    reason: 'allow get/list restricts bookings to ownerUid == request.auth.uid || isAdmin()',
  },
  {
    id: 5,
    name: 'Orphaned Slot Poisoning',
    collection: 'bookedSlots',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { slotId: '2026-12-20_1000_vaclav', bookingId: 'nonexistent' },
    reason: 'existsAfter(/bookings/$(bookingId)) fails without atomic booking creation',
  },
  {
    id: 6,
    name: 'Orphaned Booking Bypass',
    collection: 'bookings',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { slotId: 'unwritten_slot' },
    reason: 'existsAfter(/bookedSlots/$(slotId)) fails without atomic slot lock',
  },
  {
    id: 7,
    name: 'ID Poisoning',
    collection: 'bookings',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { docId: 'x'.repeat(200) },
    reason: 'isValidId(bookingId) enforces <= 128 chars and ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 8,
    name: 'Timestamp Forgery',
    collection: 'bookings',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    reason: 'incoming().createdAt == request.time rejects client-supplied timestamps',
  },
  {
    id: 9,
    name: 'Immutable Field Tampering',
    collection: 'bookings',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    payload: { priceCzk: 0, status: 'cancelled' },
    reason: 'affectedKeys().hasOnly(["status", "updatedAt"]) blocks priceCzk edits',
  },
  {
    id: 10,
    name: 'Terminal State Resurrection',
    collection: 'bookings',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    payload: { existingStatus: 'cancelled', incomingStatus: 'confirmed' },
    reason: 'Terminal state lock forbids non-admin transitions out of cancelled/completed',
  },
  {
    id: 11,
    name: 'Value Poisoning',
    collection: 'bookings',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { note: 'A'.repeat(5000), therapist: 'unknown' },
    reason: 'isValidBooking enforces note.size() <= 500 and therapist in ["vaclav", "honza"]',
  },
  {
    id: 12,
    name: 'Privilege Escalation via Admins Collection',
    collection: 'admins',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { role: 'admin' },
    reason: '/admins/{adminUid} denies all client writes',
  },
];
