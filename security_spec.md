# Security Specification — Jejak Empat Langkah

## 1. Access Control Matrix
| Collection | Read (`get`/`list`) | Create | Update | Delete |
| --- | --- | --- | --- | --- |
| `/admins/{uid}` | Self (`auth.uid == uid`) or verified admin | Verified admin only | Verified admin only | Verified admin only |
| `/site_settings/{settingId}` | Public (`get` only, doc id `main` or bounded `list`) | Verified admin only | Verified admin only | Denied |
| `/stories/{storyId}` | Public if `published == true`, or verified admin (bounded `list <= 100`) | Verified admin only | Verified admin only | Verified admin only |
| `/photos/{photoId}` | Public if `published == true`, or verified admin (bounded `list <= 100`) | Verified admin only | Verified admin only | Verified admin only |
| `/test/connection` | Public `get` (read-only connectivity check) | Denied | Denied | Denied |
| `/{document=**}` | Denied | Denied | Denied | Denied |

## 2. Invariants
- Bootstrapped admin emails `misya.bus@gmail.com` and `misya.processengineer@gmail.com` ALWAYS require `request.auth.token.email_verified == true`.
- `ownerId` must equal `request.auth.uid` on create and remain immutable on update.
- `createdAt` must be a server timestamp (`is timestamp && <= request.time`) on create and remain immutable on update.
- `updatedAt` must be a server timestamp (`is timestamp && <= request.time`) on both create and update.
- All document IDs (`storyId`, `photoId`, `settingId`, `uid`) match `^[a-zA-Z0-9_-]{1,128}$`.
- Image URLs only permit `https://...`, `http://...`, or built-in relative `images/[a-zA-Z0-9._-]+`.
- External social URLs only permit `https://...`.
- Every string field enforces strict `.size()` min/max bounds matching `firebase-blueprint.json`.

## 3. Dirty Dozen Negative Cases Audited
1. Unauthenticated write to `/stories/{id}`, `/photos/{id}`, `/site_settings/main`, `/admins/{uid}` -> Denied.
2. Signed-in non-admin write to any collection -> Denied.
3. Spoofed admin email with `email_verified == false` -> Denied.
4. Extra/shadow field (e.g., `isAdmin: true`) in create or update payload -> Denied (`hasOnly`).
5. Draft story or photo read by unauthenticated visitor (`published == false`) -> Denied.
6. Client-supplied forged `createdAt`/`updatedAt` timestamp -> Denied (`== request.time`).
7. Modifying `ownerId` or `createdAt` during update -> Denied.
8. Dangerous image URL (`javascript:alert(1)` or `data:text/html,...`) -> Denied.
9. Oversized `body` (> 12000 chars) or `title` (> 140 chars) -> Denied.
10. Invalid `author` or `category` enum values -> Denied.
11. Unbounded `list` query (`limit > 100` or omitted) -> Denied for public reads.
12. Invalid path ID containing spaces or path characters -> Denied (`isValidId`).
