# Security Specification — Pustaka Aksara

## 1. Data Invariants
1. **Role Integrity**: Only the bootstrapped verified administrator (`zhafirasamsir@gmail.com`) or an existing verified admin can manage books, adjust loan due dates, or elevate roles. Standard users can only register with `role: "member"` and cannot modify `role`, `uid`, or `createdAt`.
2. **PII Isolation**: User profiles (`users/{userId}`), loans (`loans/{loanId}` containing `userEmail`), and notifications (`notifications/{notificationId}` containing `userEmail`) are strictly readable only by the record owner (`request.auth.uid`) or a verified administrator.
3. **Referential & Inventory Integrity**: A loan (`loans/{loanId}`) cannot be created without an existing `books/{bookId}` document (`exists(...)`) that has `availableCopies >= 1`. Borrowers can only create loans for themselves (`userId == request.auth.uid`) with `status: "active"` and server-validated timestamps (`borrowedAt == request.time`, `updatedAt == request.time`).
4. **Terminal State Locking**: Once a loan reaches `status == "returned"`, non-admin users cannot transition it back or modify any fields.
5. **Strict Key & Size Enforcement**: Every collection enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, `isValidId` regex (`^[a-zA-Z0-9_\-]+$`) on document IDs, and bounded `.size()` checks on all strings.

## 2. Dirty Dozen Adversarial Payloads
1. **Privilege Escalation on User Create**: Non-admin user attempts `POST /users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Role Tampering on User Update**: Member attempts `PATCH /users/{uid}` changing `role` to `"admin"`. Expected: `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: Unverified token (`email_verified: false`) with `email: "zhafirasamsir@gmail.com"` attempts to create a book. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on Book Create**: Admin sends `books/{id}` with an extra ghost field `isVerified: true`. Expected: `PERMISSION_DENIED`.
5. **Non-Admin Book Upload/Delete**: Member attempts to create or delete a document in `books/{bookId}`. Expected: `PERMISSION_DENIED`.
6. **Arbitrary Book Copy Tampering**: Member updates `books/{bookId}` setting `totalCopies: 999` or `availableCopies: 50`. Expected: `PERMISSION_DENIED`.
7. **Loan Identity Spoofing**: User A creates a loan with `userId: "user_B"`. Expected: `PERMISSION_DENIED`.
8. **Orphaned Loan Creation**: User creates a loan referencing a nonexistent `bookId: "missing_book_999"`. Expected: `PERMISSION_DENIED`.
9. **Terminal State Bypass**: User attempts to reopen a loan whose `status` is already `"returned"` back to `"active"`. Expected: `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: User creates a loan with `borrowedAt` backdated 30 days instead of `request.time`. Expected: `PERMISSION_DENIED`.
11. **PII Blanket Read / Scrape**: User A attempts to `get` or `list` `loans` or `notifications` belonging to User B. Expected: `PERMISSION_DENIED`.
12. **Resource Poisoning via Oversized ID/String**: User attempts to write a 200-char ID with invalid symbols (`../evil`) or a 5,000-char title string. Expected: `PERMISSION_DENIED`.
