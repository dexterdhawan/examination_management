# Security Specification — Sri Sai University Examination Portal

## 1. Data Invariants
1. **Identity Integrity**: Every user profile (`/users/{uid}`) and roster entry (`/studentDirectory/{uid}`) must match `request.auth.uid` on creation and never allow self-escalation to `admin`.
2. **PII Isolation**: User email addresses remain strictly inside `/users/{uid}` (readable only by owner or verified admin). Faculty grading lookups read only `/studentDirectory/{uid}` (no email).
3. **Academic Integrity**: Students can read only their own *published* grades (`published == true`). Only faculty assigned to a course or admins may enter or update marks.
4. **Appeal Integrity**: Students can create appeals only for existing grades they own, initialized to `Submitted` with blank remarks. Once an appeal reaches `Approved` or `Rejected`, professors cannot mutate it again (only admins may correct).
5. **Broadcast Control**: Only verified admins and professors can send broadcast notifications (`all`, `student`, `professor`). Students may emit `user`-scoped alerts (e.g., when filing an appeal).
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on write, and `createdAt` is immutable on update.
7. **Schema Discipline**: Every write enforces strict `hasAll` / `hasOnly` keys and `.size()` caps synchronized with `firebase-blueprint.json`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Self-Admin Escalation** (`users/{uid}` create): `{ "role": "admin" }` by non-bootstrapped account -> **DENY**
2. **Role Tampering on Update** (`users/{uid}` update): student changes own `role` to `"professor"` -> **DENY**
3. **Cross-User PII Read** (`users/{otherUid}` get): student attempts to read another user's email -> **DENY**
4. **Unpublished Grade Leak** (`grades/{id}` get): student reads own grade with `published: false` -> **DENY**
5. **Student Mark Tampering** (`grades/{id}` update): student modifies `totalMarks` -> **DENY**
6. **Shadow Field Injection** (`subjects/{id}` create): admin adds unexpected key `isVerified: true` -> **DENY**
7. **Email Spoofing** (`admins/{uid}` create): unverified token with bootstrapped admin email -> **DENY**
8. **Broadcast Spam** (`notifications/{id}` create): student sends `audience: "all"` alert -> **DENY**
9. **Terminal Appeal Reopen** (`reEvaluations/{id}` update): professor edits an already `Approved` appeal -> **DENY**
10. **Forged Timestamp** (`examSchedules/{id}` create): client sets `createdAt` to past date -> **DENY**
11. **Oversized Contact Payload** (`contactMessages/{id}` create): `message` length > 1500 chars -> **DENY**
12. **Blanket Query Scraping** (`grades` list): student executes unscoped collection query -> **DENY**
