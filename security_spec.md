# Security Specification — Masáže na Ládví (Login-Free Booking Dropbox)

## 1. Data Invariants
1. **Strict PII Isolation (Write-Only Dropbox)**: `/bookings/{bookingId}` contains client PII (`clientName`, `clientEmail`, `clientPhone`, `note`). It is strictly `allow create` only — `allow get`, `allow list`, `allow update`, and `allow delete` are unconditionally `false` for all client SDK callers so no visitor can ever read, enumerate, modify, or erase any client's personal data.
2. **Public Non-PII Calendar Occupancy**: `/bookedSlots/{slotId}` stores only non-PII occupancy metadata (`date`, `time`, `therapist`, `serviceId`, `durationMin`, `status: 'booked'`, `bookingId`, timestamps). It is append-only (`allow update: if false; allow delete: if false;`) so no visitor can clear or overwrite an existing appointment lock.
3. **Atomic Pairing (`existsAfter` / `getAfter`)**: Every `/bookedSlots/{slotId}` creation MUST be paired in the same Firestore `writeBatch` with a matching `/bookings/{bookingId}` creation, and vice versa. Orphaned locks or orphaned bookings are rejected.
4. **Strict Schema & Size Enforcement**: Every field is type-checked, length-bounded, regex-validated, and guarded with `hasAll()` + `hasOnly()` to reject shadow fields, value poisoning, and oversized payloads.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`.
6. **Deterministic Slot Key**: `slotId` must match `date + '_' + time.replace(':', '') + '_' + therapist` and `time` must be one of the studio's valid hourly slots (`09:00`–`18:00`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **PII Read Attempt**: `getDoc(doc(db, 'bookings', 'bk_12345'))` -> DENIED (`allow get: if false`).
2. **PII List/Scrape Attempt**: `getDocs(collection(db, 'bookings'))` -> DENIED (`allow list: if false`).
3. **Slot Deletion Vandalism**: `deleteDoc(doc(db, 'bookedSlots', '2026-12-20_1000_vaclav'))` -> DENIED (`allow delete: if false`).
4. **Slot Overwrite/Update**: `updateDoc(doc(db, 'bookedSlots', '2026-12-20_1000_vaclav'), { status: 'free' })` -> DENIED (`allow update: if false`).
5. **Booking Tampering**: `updateDoc(doc(db, 'bookings', 'bk_12345'), { status: 'cancelled' })` -> DENIED (`allow update: if false`).
6. **Orphaned Slot Lock**: Creating `/bookedSlots/{slotId}` without a paired `/bookings/{bookingId}` in the same batch -> DENIED (`existsAfter` check).
7. **Orphaned Booking**: Creating `/bookings/{bookingId}` without a paired `/bookedSlots/{slotId}` in the same batch -> DENIED (`existsAfter` check).
8. **Shadow Field Injection**: Including extra key `isAdmin: true` in booking or slot payload -> DENIED (`hasOnly` check).
9. **ID Poisoning**: Creating `/bookings/{id}` with 200-char or invalid-character ID -> DENIED (`isValidId` check).
10. **Price / Duration Manipulation**: Setting `priceCzk: 0` or `durationMin: 999` -> DENIED (boundary checks).
11. **Backdated Timestamp**: Passing a client-crafted `createdAt` instead of `serverTimestamp()` -> DENIED (`incoming().createdAt == request.time`).
12. **State Mismatch**: Submitting `isOnRequest: true` with `status: 'confirmed'` -> DENIED (state invariant).
