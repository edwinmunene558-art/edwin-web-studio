# CreatorPulse Security Specification & Invariants

## Data Invariants
1. A user account document `/users/{userId}` can only be read, created, or updated by the verified user matching `userId`.
2. A linked channel `/channels/{channelId}` requires `ownerId == request.auth.uid`, valid bounded `collaboratorIds` (`<= 20`), and server-enforced `createdAt` / `updatedAt == request.time`.
3. Child resources `/channels/{channelId}/videos/{videoId}` and `/channels/{channelId}/generatedAssets/{assetId}` enforce parent existence and ownership via the Master Gate `get()` on `/channels/{channelId}`.
4. Schedules (`/schedules/{scheduleId}`) and Milestones (`/milestones/{milestoneId}`) lock terminal states (`published` and `completed`) against further mutations.
5. CRM leads (`/crmLeads/{leadId}`) and Encrypted Backups (`/backups/{backupId}`) are strictly owner-scoped on `get`, `list`, `create`, `update`, and `delete`.

## Dirty Dozen Adversarial Payloads
1. Shadow Update on `/users/u1`: `{ uid: "u1", ..., isAdmin: true }` -> DENIED (`hasOnly` rejects ghost key).
2. Unverified Email Write on `/channels/c1`: `email_verified: false` -> DENIED.
3. Identity Spoofing on `/channels/c1`: `{ ownerId: "victim_uid", ... }` -> DENIED (`ownerId == request.auth.uid`).
4. Resource Poisoning ID: path `/channels/` + 200-char ID -> DENIED (`isValidId` max 128 chars, regex).
5. Unbounded Collaborator List: `collaboratorIds` with 25 UIDs -> DENIED (`size() <= 20`).
6. Timestamp Forgery: `createdAt: "2020-01-01T00:00:00Z"` -> DENIED (`createdAt == request.time`).
7. Cross-Tenant Subcollection Write: creating `/channels/victimChannel/videos/v1` -> DENIED (Master Gate `get()`).
8. Terminal State Tampering: updating `/milestones/m1` when `status == "completed"` -> DENIED.
9. Published Schedule Tampering: updating `/schedules/s1` when `status == "published"` -> DENIED.
10. PII Blanket Read: reading `/users/otherUser` as authenticated non-owner -> DENIED.
11. Unscoped List Query: `list` on `/crmLeads` without `ownerId == request.auth.uid` filter -> DENIED.
12. Value Poisoning: updating `dealValueUsd` to `"invalid_string"` or negative number -> DENIED (`isValidCrmLead`).
