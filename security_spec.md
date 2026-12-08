# Firestore Security Specification

## 1. Data Invariants
- `/worldMaps/{mapId}` contains public, non-PII 3D game world geometry and spawn coordinates; `get` is permitted only for valid alphanumeric/underscore/hyphen document IDs (`<= 128` chars), `list` is denied, and writes are strictly restricted to verified administrators (`request.auth.token.email_verified == true` and admin email or `/admins/{uid}` entry).
- Every array inside `WorldMap` (`monsterSpawns <= 16`, `crystalCoords <= 24`, `treeCoords <= 200`, `rockCoords <= 80`) is strictly bounded and type-checked on its first element.
- `/playerSaves/{userId}` stores non-PII player combat progression (`level`, `exp`, `monstersSlain`, `manaHits`, `lastMapId`, `updatedAt`); only the verified owner (`request.auth.uid == userId && email_verified`) or admin may read/write, and `userId` is immutable.
- All timestamps (`updatedAt`) must equal `request.time`.

## 2. Adversarial Test Payloads
1. Unauthenticated write to `/worldMaps/aether_meadow_v1` -> `PERMISSION_DENIED`.
2. Non-admin verified user attempt to overwrite `/worldMaps/aether_meadow_v1` -> `PERMISSION_DENIED`.
3. Admin with `email_verified: false` attempt to write `/worldMaps/aether_meadow_v1` -> `PERMISSION_DENIED`.
4. Path poisoning with oversized `mapId` (>128 chars) or invalid characters -> `PERMISSION_DENIED`.
5. Shadow field injection (`extraAdminFlag: true`) in `worldMaps` or `playerSaves` -> `PERMISSION_DENIED`.
6. Unbounded array injection (`treeCoords` length > 200) -> `PERMISSION_DENIED`.
7. Forged `updatedAt` client timestamp (`!= request.time`) -> `PERMISSION_DENIED`.
8. Cross-user read/write of `/playerSaves/{otherUid}` -> `PERMISSION_DENIED`.
9. Mutating `userId` field during `/playerSaves/{uid}` update -> `PERMISSION_DENIED`.
10. Blanket collection list query on `/worldMaps` or `/playerSaves` -> `PERMISSION_DENIED`.
11. Out-of-bounds `level` (< 1 or > 99) or negative `monstersSlain` in `playerSaves` -> `PERMISSION_DENIED`.
12. Client write to `/admins/{uid}` -> `PERMISSION_DENIED`.
