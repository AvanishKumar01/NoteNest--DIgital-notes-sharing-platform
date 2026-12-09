# Security Specification & Threat Model (`NoteNest`)

## 1. Data Invariants
1. **Identity Isolation**: `/users/{userId}` holds academic profile metadata only (no email PII, no `role` or `isAdmin` field). Email PII lives in `/users/{userId}/private/info` and is readable/writable strictly by the owner or Admin.
2. **No Self-Assigned Privileges**: Only the bootstrapped Admin (`avanish.kumar_cs26@gla.ac.in`, `email_verified == true`) or `/admins/{uid}` documents may manage `/crAssignments` and `/reviewerAccess/{emailKey}`. Normal students can never promote themselves to CR or Admin.
3. **Mandatory Pending State**: Every newly created note under `/notes/{noteId}` MUST start with `status == 'pending'`, `downloadCount == 0`, `authorId == request.auth.uid`, and server timestamps (`request.time`).
4. **Section-Scoped CR Moderation**: A Reviewer (CR) may read, approve, or reject ONLY notes whose `(course, semester, section)` strictly matches their active `/reviewerAccess/{myEmailKey()}` assignment, and cannot alter the note's `course`, `semester`, `section`, or `authorId`.
5. **No Student Access to Other Pending/Rejected Notes**: `allow list` and `allow get` on `/notes/{noteId}` strictly forbid normal students from reading or listing unapproved notes authored by other users.
6. **Private Bookmarks & Ownership**: `/users/{userId}/bookmarks/{noteId}` is strictly isolated to `userId == request.auth.uid`. Contributors can manage/delete only their own unapproved notes.
7. **Master Gate on PDF Attachments**: `/noteFiles/{noteId}` and `/noteFiles/{noteId}/chunks/{chunkId}` verify parent `/notes/{noteId}` ownership on write and enforce the exact same read permissions (`approved || author || scoped CR || Admin`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Self-Approve on Upload**: Student creates `/notes/n1` with `status: 'approved'` -> **DENIED**.
2. **Ghost Field / Shadow Key Injection**: Student creates `/notes/n1` with extra key `isVerified: true` -> **DENIED** by `keys().hasOnly(...)`.
3. **Privilege Escalation in Profile**: Student creates `/users/{uid}` with `role: 'admin'` or `isAdmin: true` -> **DENIED** by strict key allowlist.
4. **Student Reading Pending Queue**: Student runs `list` on `/notes` with `where('status', '==', 'pending')` -> **DENIED** because `resource.data` is evaluated per rule.
5. **Student Approving Own Note**: Student updates `/notes/n1` changing `status` from `'pending'` to `'approved'` -> **DENIED**.
6. **Cross-Section CR Moderation**: CR assigned to `(B.Tech CSE, 4, A)` attempts to approve/reject a note in `(B.Tech CSE, 5, B)` -> **DENIED** by `isCrForNote(existing())`.
7. **Unverified Email Spoof**: User with `email: 'avanish.kumar_cs26@gla.ac.in'` and `email_verified: false` attempts admin write -> **DENIED** by `request.auth.token.email_verified == true`.
8. **Cross-User Bookmark Snooping**: Student A attempts `get` or `list` on `/users/{studentB}/bookmarks` -> **DENIED**.
9. **PII Snooping**: Student A attempts `get` on `/users/{studentB}/private/info` -> **DENIED**.
10. **Client-Spoofed Timestamp**: Student creates `/notes/n1` with backdated `createdAt` not equal to `request.time` -> **DENIED**.
11. **Oversized ID Poisoning**: Attacker targets `/notes/` with a 200-char ID or invalid characters (`../admin`) -> **DENIED** by `isValidId()`.
12. **Orphaned PDF Chunk Injection**: Attacker writes to `/noteFiles/fakeNote/chunks/0` without owning parent `/notes/fakeNote` -> **DENIED** by `exists()` + `get()` Master Gate.
