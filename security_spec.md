# Security Specification — Fatuga School Multi-Position RBAC

## 1. Data Invariants
1. **Verified Identity**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **No Self-Role Escalation**: No user can set or modify their own `position` or `assignedClassId` except to their server-verified bootstrap UID (`ADMIN_UID`, `FINANCE_UID`, `TEACHER_UID`), an existing Admin-signed `/staffInvites/{email}`, or an Admin-signed `/parentLinks/{email}`.
3. **Unknown Account Lockdown (`pending`)**: Unrecognized verified Google accounts default to `position: 'pending'` and are denied read/write access to all campus collections (`classes`, `students`, `feeAccounts`, `receipts`, `closings`, `attendance`, `auditLogs`, `examMarks`, `examSchedules`, `announcements`, `approvals`).
4. **Fee Data Separation**: Student registration documents in `/students/{studentId}` contain zero fee balances or payment totals; all financial balances live in `/feeAccounts/{studentId}`, `/receipts/{receiptNo}`, and `/closings/{closingId}`.
5. **Admin Finance Read-Only Boundary**: Admin (`bR0pV4iTNmN8PUvf0RrTmyuDwiA3`) can read `/feeAccounts`, `/receipts`, and `/closings`, but cannot create, update, or delete any finance document.
6. **Finance Academic Isolation**: Finance (`eWUIIvpKwXafozguBqteDu2E0S92`) has zero read or write access to `/attendance`, `/auditLogs`, `/examMarks`, `/examSchedules`, `/staffInvites`, `/parentLinks`, or `/approvals`. Finance receipts cannot be deleted; corrections are permitted only via state transition to `status: 'Reversed'`.
7. **Teacher Single-Class Isolation**: Teachers can access only `/students`, `/classes`, `/attendance`, `/auditLogs`, `/examMarks`, and `/examSchedules` matching their single `assignedClassId`, and have zero access to finance collections or other classes.
8. **Parent Own-Child Read-Only Isolation**: Parents matched by verified `request.auth.token.email.lower() == parentGmail` have read-only access to their own children's `/students`, `/feeAccounts`, `/receipts`, `/attendance`, and `/examMarks`, with zero write permissions anywhere.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation (Pending -> Admin)**: Pending user sends `create /users/{uid}` with `position: 'admin'`. -> `PERMISSION_DENIED`.
2. **Self-Role Mutation**: Teacher sends `update /users/{uid}` changing `position: 'admin'` or changing `assignedClassId` to another class. -> `PERMISSION_DENIED`.
3. **Unverified Email Spoofing**: Request with `email_verified: false` tries to read `/students` or `/feeAccounts`. -> `PERMISSION_DENIED`.
4. **Pending User Snooping**: Pending account attempts `list /students` or `list /announcements`. -> `PERMISSION_DENIED`.
5. **Admin Finance Write**: Admin (`bR0pV4iTNmN8PUvf0RrTmyuDwiA3`) attempts `create /receipts/FS-REC-999` or `update /feeAccounts/FS-2025-0104`. -> `PERMISSION_DENIED`.
6. **Finance Receipt Deletion**: Finance (`eWUIIvpKwXafozguBqteDu2E0S92`) attempts `delete /receipts/FS-REC-2025-0841`. -> `PERMISSION_DENIED`.
7. **Finance Attendance/Marks Access**: Finance attempts `list /attendance` or `update /examMarks/FS-2025-0104`. -> `PERMISSION_DENIED`.
8. **Teacher Cross-Class Read/Write**: Teacher assigned `s3drjzaxtDMPsQswX9G1CondlVW2` attempts `get /students/OTHER` or `update /examMarks/OTHER` belonging to another `classId`. -> `PERMISSION_DENIED`.
9. **Teacher Fee Access**: Teacher attempts `list /feeAccounts` or `get /receipts/FS-REC-2025-0841`. -> `PERMISSION_DENIED`.
10. **Parent Cross-Family Read**: Parent `alpha@gmail.com` queries `/students` or `/examMarks` without `parentGmail == 'alpha@gmail.com'`. -> `PERMISSION_DENIED`.
11. **Parent Write Attempt**: Parent attempts `update /attendance/{id}` or `create /receipts/{id}`. -> `PERMISSION_DENIED`.
12. **Shadow Field / Resource Poisoning**: Authorized staff attempts `create` or `update` with an undocumented `ghostField: true`, invalid `createdAt != request.time`, or 5KB path ID. -> `PERMISSION_DENIED`.
