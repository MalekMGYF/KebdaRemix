# Kebda Master — Firestore Security Specification (Phase 0)

## Data Invariants
1. **Owner-Only User Profiles (`users/{userId}`)**:
   - Only the authenticated, email-verified user whose `request.auth.uid == userId` may read (`get`), create, or update their own `users/{userId}` document.
   - Blanket `list` queries on `/users` are strictly denied to prevent user enumeration or PII leakage.
   - `uid` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
2. **Master-Gated Cloud Saves (`users/{userId}/gameData/{saveId}`)**:
   - Only `saveId == 'save'` is permitted.
   - Writes require the parent `/users/{userId}` document to exist with `data.uid == request.auth.uid`, `ownerId == request.auth.uid`, `version == 1`, and bounded native maps (`classic`, `story`, `communityToggles`).
   - All array fields inside `classic` and `story` are strictly bounded in size (e.g., `<= 40`) and validated before sync.
   - No `list` scraping across other users' `gameData`.
3. **Public Non-PII Announcements (`announcements/{announcementId}`)**:
   - Reads (`get`, `list`) are allowed strictly when `resource.data.active == true`. Inactive/draft announcements are never exposed to non-admin clients.
   - Writes (`create`, `update`, `delete`) are restricted strictly to verified admins (`isAdmin()`).
4. **Admin Isolation (`admins/{adminId}`)**:
   - Client writes are universally denied (`allow write: if false`) so users cannot escalate privileges.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read on `users/userA`**: Fails `isSignedIn()`.
2. **Cross-user `get` on `users/userB` by `userA`**: Fails `request.auth.uid == userId`.
3. **Blanket `list` query on `users` by `userA`**: Fails `allow list: if false`.
4. **Unverified email create on `users/userA` (`email_verified: false`)**: Fails `isVerifiedUser()`.
5. **UID spoofing on `users/userA` create (`uid: 'userB'`)**: Fails `data.uid == request.auth.uid`.
6. **Ghost field injection on `users/userA` (`isAdmin: true`)**: Fails `keys().hasOnly(...)`.
7. **Forged client timestamp (`createdAt` != `request.time`)**: Fails `incoming().createdAt == request.time`.
8. **Mutating immutable `uid` or `createdAt` on `users/userA` update**: Fails `affectedKeys().hasOnly(...)` & immutability check.
9. **Oversized `displayName` (> 80 chars) or invalid `userId` (> 128 chars / invalid chars)**: Fails `isValidId()` / `.size() <= 80`.
10. **Cross-user write or unvalidated array poisoning (> 40 items) in `users/userA/gameData/save`**: Fails owner check and `.size() <= 40` array guard.
11. **Self-assigned admin write to `admins/userA`**: Fails `allow write: if false`.
12. **Reading inactive announcement (`active: false`) or creating announcement without admin verification (`email_verified: false`)**: Fails `resource.data.active == true` and `isAdmin()`.
