# NoteNest — Digital Notes Sharing Platform (GLA University)

NoteNest is a full-stack academic notes sharing web application built for GLA University students, Contributors, Class Representatives (CRs), and Platform Admins. Students can upload unit-wise PDF lecture notes, filter notes by semester, section, and unit, keep private bookmarks, and generate AI-powered exam revision summaries. Class Representatives moderate submissions strictly for their assigned course, semester, and section.

---

## Live Website Links

- **Development Preview URL**: https://ais-dev-t6mtljddizywbuzhsvh35k-376415506305.asia-northeast1.run.app
- **Shared App URL**: https://ais-pre-t6mtljddizywbuzhsvh35k-376415506305.asia-northeast1.run.app

---

## Beginner-Friendly Architecture Overview (Viva Guide)

Think of **NoteNest** as three connected layers working together:

1. **Frontend (React + TypeScript + Tailwind CSS)**
   - Shows the Student Contributor Login/Signup portal (`/`), the separate Reviewer/CR Sign-In portal (`/?portal=reviewer`), Browse Notes, Upload Notes, My Library, Note Details, and the CR/Admin Review Dashboard.
   - Prevents normal students from opening the Review Dashboard in the browser UI.
2. **Backend API Server (`server.ts` — Node.js + Express + Gemini AI)**
   - Serves the React app and provides `POST /api/notes/summarize` and `GET /api/health`.
   - Verifies the user's Firebase ID Token and `email_verified` status on the server before calling Gemini AI, keeping the `GEMINI_API_KEY` secret completely hidden from browsers.
3. **Database, Authentication & Cloud PDF Storage (Firebase)**
   - **Firebase Authentication**: Manages accounts for Contributors, Class Representatives, and Admins.
   - **Cloud Firestore** (Database ID: `ai-studio-gladigitalnotes-df726a34-ad0a-4813-8a82-7a8238c7053b`): Stores user profiles, private bookmarks, notes metadata, moderation status (`pending` / `approved` / `rejected`), rejection reasons, reports, AI summaries, CR section assignments, and online PDF file chunks (`/noteFiles/{noteId}/chunks/{i}`).
   - **Firebase Storage** (optional upgrade with automatic fallback): Uploads directly to `notes/{authorId}/{noteId}/{fileName}` when Storage is activated in Firebase Console, and automatically falls back to encrypted/secured Firestore online binary chunks so PDFs persist across logouts and different devices right out of the box.

---

## How Roles & Two Separate Login Portals Work

| Role | Login Portal | What They Can Do | Security Enforcement |
| --- | --- | --- | --- |
| **Student Contributor** | Student Portal (`/`) | Sign up or sign in, set Course/Semester/Section profile, upload PDFs (`pending`), edit/resubmit/delete own unapproved notes, manage private bookmarks, view approved notes, generate AI summaries, submit reports | Cannot open Review Dashboard (`?view=review` redirects away); `firestore.rules` blocks creating pre-approved notes or writing `status: 'approved'`/`'rejected'`. |
| **Class Representative (Reviewer)** | Reviewer Portal (`/?portal=reviewer`) | Must be added by Admin first (`crAssignments` + `reviewerAccess`). Can inspect pending PDFs, approve or reject with a reason (>= 10 chars), and resolve reports **only for their assigned Course, Semester, and Section**. | Normal students trying to sign in via `?portal=reviewer` are immediately signed out with Access Denied. Cross-section reads/approvals are blocked in `firestore.rules`. |
| **Platform Admin** | Reviewer Portal (`/?portal=reviewer`) | Full moderation view across all sections, resolves any report, assigns/updates/revokes CR emails and their Course/Semester/Section scope. | Bootstrapped to `avanish.kumar_cs26@gla.ac.in` (verified email) or `/admins/{uid}` documents. |

---

## Key Security & Validation Safeguards

1. **Real PDF Magic-Byte Validation (`src/utils/pdfHelper.ts`)**
   - Checks `.pdf` file extension, MIME type (`application/pdf`), non-zero size, `<= 15 MB` limit, and reads the first 5 bytes of the file (`%PDF-`) so a `.txt`, `.jpg`, or `.exe` renamed to `.pdf` is rejected immediately.
   - Handles Chrome `NotReadableError` / `SecurityError` gracefully with clear instructions instead of unsafe browser workarounds.
2. **Server-Side Database Rules (`firestore.rules`)**
   - Every query and write enforces `request.auth != null` and `email_verified == true`.
   - Private user data (`/users/{uid}/private/info` and `/users/{uid}/bookmarks/{noteId}`) is readable and writable only by the owner (`request.auth.uid == userId`).
   - Only `approved` notes appear in Browse Notes; unapproved notes are readable only by their author, their section's CR, or Admin.
3. **Server-Side AI Proxy (`server.ts`)**
   - Gemini API calls run exclusively on the backend (`server.ts`) after checking `Authorization: Bearer <Firebase ID Token>`.

---

## Setup Instructions

### Already Configured Out of the Box
- Firebase Project (`gen-lang-client-0146076929`) and Firestore Database (`ai-studio-gladigitalnotes-df726a34-ad0a-4813-8a82-7a8238c7053b`) are connected via `firebase-applet-config.json`.
- Hardened `firestore.rules` are already deployed.
- **Google Sign-In** works immediately for both Student Contributors and Reviewers.
- **Online Cross-Device PDF Persistence** works immediately via secured Firestore binary chunks (`/noteFiles/{noteId}/chunks/{i}`).

### Optional Firebase Console Toggles (Recommended for Full Email/Password + Bucket Storage)
1. **Enable Email & Password Accounts**:
   - Open [Firebase Console](https://console.firebase.google.com/) -> project `gen-lang-client-0146076929`.
   - Go to **Authentication** -> **Sign-in method** -> click **Email/Password** -> enable it and click **Save**.
2. **Enable Firebase Storage Bucket (Optional)**:
   - In the same Firebase project, go to **Storage** -> **Get started** to activate `gen-lang-client-0146076929.firebasestorage.app`.
   - Paste the contents of `storage.rules` into the Storage **Rules** tab and publish. Once active, NoteNest automatically stores new PDFs directly in Firebase Storage while staying compatible with existing Firestore-stored PDFs.

### Running Locally
```bash
npm install
# Ensure GEMINI_API_KEY and Firebase Admin env vars are set in .env (never commit .env)
npm run dev
```
Open `http://localhost:3000` for Student Contributor Login, or `http://localhost:3000/?portal=reviewer` for Reviewer / CR Sign-In.

### Deploying to Vercel
NoteNest is configured for Vercel via `vercel.json`, Vite static output (`dist/`), and Serverless API entry points (`api/health.ts`, `api/notes/summarize.ts`, `api/index.ts`) backed by `server/api.ts`:

1. Import the repository in **Vercel** (`Framework Preset: Vite`, Build Command: `npm run build`, Output Directory: `dist`).
2. Add the **Server-Side Environment Variables** in **Vercel Project Settings -> Environment Variables**:
   - `GEMINI_API_KEY` *(Required)*: Your Google Gemini API key for AI study summaries.
   - `GEMINI_MODEL` *(Optional)*: Model override (defaults to `gemini-4-hydrogen`).
   - `FIREBASE_PROJECT_ID` *(Recommended)*: `gen-lang-client-0146076929`
   - `FIREBASE_CLIENT_EMAIL` *(Recommended)*: Service account email from Firebase Console -> Project Settings -> Service accounts.
   - `FIREBASE_PRIVATE_KEY` *(Recommended)*: Service account private key (with `\n` newlines).
   - `FIREBASE_SERVICE_ACCOUNT_KEY` *(Alternative to the 3 individual Firebase Admin vars above)*: Full service account JSON string.
   - Optional `VITE_FIREBASE_*` public Web SDK overrides if you want to override `firebase-applet-config.json`.
3. Add your deployed Vercel domain (`your-app.vercel.app`) to **Firebase Console -> Authentication -> Settings -> Authorized domains** so Google Sign-In works on your Vercel URL.

---

## Verification & Test Coverage Summary

| Check | Result | What It Verified |
| --- | --- | --- |
| `npm run build` & `tsc --noEmit` | Passed | Clean TypeScript types and production Vite bundle with zero errors. |
| `npx eslint firestore.rules` | Passed (0 errors, 0 warnings) | Verified security rule syntax and best practices using `@firebase/eslint-plugin-security-rules`. |
| `npx tsx firestore.rules.test.ts` | Passed (12/12 assertions) | Verified default-deny catch-all, verified-email requirement, self-approval prevention, cross-section CR isolation, mandatory rejection reason (>= 10 chars), strict schema allowlists, PII isolation, and private per-user bookmarks. |
| PDF Validation Suite (`validatePdfFile`) | Passed (5/5 cases) | Accepted valid `%PDF-1.4` files; rejected plain-text files renamed as `.pdf`, non-`.pdf` extensions, `0`-byte files, and unsafe MIME types (`text/html`). |
| Live Express Server Auth Checks | Passed | `GET /api/health` returned `200 OK`; `POST /api/notes/summarize` rejected unauthenticated requests and invalid Bearer tokens with `401 Unauthorized`. |

---

## Quick Viva Questions & Answers

**Q: Why are there two separate sign-in pages?**
- Students use the Contributor Portal to sign up, upload PDFs, and browse approved notes. Class Representatives and Admins use the Reviewer Sign-In (`?portal=reviewer`), which checks `/reviewerAccess/{emailKey}` and `/admins/{uid}` before granting access. Even if a normal student manually enters `?view=review` in the URL or attempts a direct database request, both the React router and `firestore.rules` block them.

**Q: How do you stop someone from renaming a `.txt` or `.jpg` file to `.pdf` and uploading it?**
- `validatePdfFile()` checks three things: `.pdf` extension, `application/pdf` MIME type, and the actual binary header (`%PDF-`, bytes `0x25 0x50 0x44 0x46 0x2D`) using `File.slice(0, 5).arrayBuffer()`.

**Q: How are PDFs saved online if users log out or switch devices?**
- Each uploaded PDF is uploaded to Firebase Storage (when activated) or split into 360 KB chunks in Firestore `/noteFiles/{noteId}/chunks/{index}` alongside its note document in `/notes/{noteId}`. Signing in on another device fetches the same online note record and reconstructs the PDF blob for downloading and Gemini AI summarization.

**Q: Why is the CR restricted to a single Course, Semester, and Section?**
- The Admin assigns a CR's email along with `course`, `semester`, and `section`. Firestore security rules compare `resource.data.course`, `semester`, and `section` against the CR's `/reviewerAccess/{emailKey}` record on the server, preventing any CR from viewing or moderating another section's submissions.
