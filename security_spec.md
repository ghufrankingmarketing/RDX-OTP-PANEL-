# RDX OTP PANEL — Firestore Security Specification

## 1. Data Invariants
1. A `users/{userId}` document may only be created or read by the matching authenticated user (`request.auth.uid == userId`) with a verified email (`request.auth.token.email_verified == true`), or by a verified administrator.
2. PII (`email`, `emailVerified`) is isolated under `users/{userId}/private/info` and is strictly unreadable by other signed-in users.
3. All `createdAt` and `updatedAt` timestamps must match `request.time`; `createdAt` and `uid` are immutable on update.
4. No client may self-assign admin privileges (`admins` writes are denied from clients) or inject unvalidated shadow fields (`keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`).
5. `public_config` is publicly readable (`get`) while mutations require verified admin identity.

## 2. Dirty Dozen Adversarial Payloads
1. Cross-user profile read (`get /users/otherUid` by non-owner) -> `PERMISSION_DENIED`
2. Cross-user PII read (`get /users/otherUid/private/info`) -> `PERMISSION_DENIED`
3. Unverified email write (`create /users/uid` with `email_verified: false`) -> `PERMISSION_DENIED`
4. Identity spoofing (`create /users/uidA` with `uid: "uidB"`) -> `PERMISSION_DENIED`
5. Shadow field injection (`create /users/uid` adding `isAdmin: true` or `walletBalance: 99999`) -> `PERMISSION_DENIED`
6. Invalid currency enum (`preferredCurrency: "BTC"`) -> `PERMISSION_DENIED`
7. Oversized displayName (`displayName` > 80 chars) -> `PERMISSION_DENIED`
8. Fake `createdAt` timestamp (client timestamp != `request.time`) -> `PERMISSION_DENIED`
9. Immutable field tampering (`update /users/uid` changing `uid` or `createdAt`) -> `PERMISSION_DENIED`
10. Blank collection list scraping (`list /users` by regular user) -> `PERMISSION_DENIED`
11. Unverified admin email spoof (`write /public_config/site` with `email_verified: false`) -> `PERMISSION_DENIED`
12. Path ID poisoning (`get /users/` with invalid ID > 128 chars or special characters) -> `PERMISSION_DENIED`
