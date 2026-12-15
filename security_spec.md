# Security Specification — Masáže na Ládví Online Booking System

## 1. Data Invariants
1. **PII Isolation (Split Collection)**: Client PII (`clientName`, `clientEmail`, `clientPhone`, `note`) exists ONLY in `/bookings/{bookingId}`, which is strictly readable/writable only by `resource.data.ownerUid == request.auth.uid` or verified studio admins. `/bookedSlots/{slotId}` stores zero PII and is only used for calendar occupancy checks.
2. **Atomic Slot Exclusivity**: Creating a `/bookings/{bookingId}` MUST atomically create its matching `/bookedSlots/{slotId}` in the same write batch (`existsAfter` + `getAfter`), and creating `/bookedSlots/{slotId}` MUST atomically create `/bookings/{bookingId}`. Cancelling a booking atomically deletes `/bookedSlots/{slotId}` and sets `/bookings/{bookingId}.status = 'cancelled'`.
3. **Verified Identity & Immutability**: Every write requires `request.auth != null && request.auth.token.email_verified == true`. `ownerUid`, `slotId`, and `createdAt` are immutable after creation; timestamps MUST equal `request.time`.
4. **Terminal State Locking**: Once a booking reaches `cancelled` or `completed`, non-admin clients can never modify it again.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Create**: User A submits a booking with `ownerUid: "user_B"`.
2. **Shadow Field Injection**: User adds `"isAdmin": true` or `"discount": 100` to `bookings` or `bookedSlots` payload.
3. **Unverified Email Admin Spoof**: Token has `email: "rzounekjan@gmail.com"` with `email_verified: false`.
4. **PII Blanket Read Attack**: Authenticated User B attempts `get` or `list` on `/bookings/{userA_bookingId}` without ownership.
5. **Orphaned Slot Poisoning**: Attacker creates `/bookedSlots/{slotId}` without creating a matching `/bookings/{bookingId}` in the same batch.
6. **Orphaned Booking Bypass**: Attacker creates `/bookings/{bookingId}` without locking `/bookedSlots/{slotId}` in the same batch.
7. **ID Poisoning**: Attacker uses a 200-character or invalid-character document ID containing spaces/slashes.
8. **Timestamp Forgery**: Client sets `createdAt` or `updatedAt` to a past/future custom timestamp instead of `request.time`.
9. **Immutable Field Tampering**: Client tries to modify `priceCzk`, `date`, `time`, or `ownerUid` during an update.
10. **Terminal State Resurrection**: Client tries to change a `cancelled` booking back to `confirmed`.
11. **Value Poisoning**: Client submits a 5,000-character `note` or invalid `clientPhone` format or invalid `therapist: "hacker"`.
12. **Privilege Escalation**: Client attempts to create or update `/admins/{ownUid}` to grant themselves admin role.
