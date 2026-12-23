# Sri Sai University, Palampur — Examination Management System

A full-stack university examination management portal built with **React**, **TypeScript**, **Tailwind CSS v4**, **Firebase Authentication (Google Sign-In)**, **Cloud Firestore**, **Recharts**, and **jsPDF**.

> **Academic Project Attribution**  
> Designed & developed by **Sujal**  
> Final Year **Bachelor of Computer Applications (BCA)**  
> Department of Computer Applications, **Sri Sai University, Palampur**  
> Pathankot–Manali Highway (NH-154), Baijnath Road, VPO Sungal, Palampur, District Kangra, Himachal Pradesh — 176061

---

## Key Features

### Public Website
- **Editorial Landing Page** with Palampur Dhauladhar campus visuals, university overview, asymmetric capabilities showcase, and a live interactive **10-Point Indian CBCS Grade Calculator**.
- **About Us** detailing Sri Sai University schools/departments, examination cell mandate, and student project credit.
- **Contact Us** with real university address/phone/email details and a validated inquiry form persisted directly to Cloud Firestore.
- **Terms & Conditions** and **Privacy Policy** tailored to examination data handling and Firebase security.
- **Login / Sign-Up Page** powered by Firebase Google Sign-In (`signInWithPopup`).
- **Full Light & Dark Mode** with persistent theme preferences using Tailwind CSS v4 `@custom-variant dark`.

### Role-Based Examination Portal
- **Administrators (Controller of Examinations)**
  - Manage academic **Subjects**, credits, and faculty assignments.
  - Create, edit, delete, and publish **Exam Schedules** with live **room/time conflict detection** and broadcast alerts.
  - Inspect and manage **Users & Roles** (`student`, `professor`, `admin`).
  - Enter/update marks, review **Re-evaluation Appeals**, read **Contact Inquiries**, view university-wide **Analytics**, and export CSV reports.
  - One-click guarded **Load Sample University Data** action (runs once via sentinel lock) to populate authentic BCA, B.Tech CSE, B.Pharm, and MBA records for demonstration.
- **Professors (Faculty Examiners)**
  - View assigned subjects and published examination timetable.
  - Record **Internal (0–30)** and **External (0–70)** marks with automatic real-time 10-point CBCS letter grade, grade point, and pass/reappear computation.
  - Review student **Re-evaluation Appeals** and approve revised scores (atomically updating transcripts and sending live alerts).
  - Explore **Performance Analytics** and export marksheets as CSV.
- **Students**
  - Track upcoming **Examination Schedules** and hall assignments.
  - Preview and download an official **PDF Admit Card / Hall Ticket** (university crest, roll number, candidate photo frame, timetable, instructions, signature blocks).
  - View semester-wise **CBCS Results**, SGPA, cumulative CGPA, and division standing.
  - Download an official **PDF Report Card / Statement of Grades** and export transcript as CSV.
  - Submit **Re-evaluation / Grade Appeal Requests** directly from any published course result and receive live status alerts.
- **Real-Time Notifications Drawer**
  - Live Cloud Firestore `onSnapshot` alerts for schedule publications, grade releases, appeal decisions, and announcements.

---

## 10-Point Indian CBCS Grading Scale

| Letter Grade | Performance Description | Marks Range (%) | Grade Point | Outcome |
| :--- | :--- | :--- | :--- | :--- |
| **O** | Outstanding | 90 – 100 | 10 | Pass |
| **A+** | Excellent | 80 – 89 | 9 | Pass |
| **A** | Very Good | 70 – 79 | 8 | Pass |
| **B+** | Good | 60 – 69 | 7 | Pass |
| **B** | Above Average | 50 – 59 | 6 | Pass |
| **C** | Average | 45 – 49 | 5 | Pass |
| **P** | Pass | 40 – 44 | 4 | Pass |
| **F** | Fail / Reappear | 0 – 39 | 0 | Fail |

**SGPA Formula:**

```text
SGPA = Σ (Course Credits × Grade Point) / Σ (Total Course Credits)
```

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Typography:** Fraunces (Display Serif), Plus Jakarta Sans (UI Body), JetBrains Mono (Tabular Figures)
- **Authentication & Database:** Firebase Auth (Google Sign-In) & Cloud Firestore
- **Charts & Analytics:** Recharts (`BarChart`, `PieChart`, `LineChart`)
- **PDF & CSV Exports:** `jspdf`, `jspdf-autotable`, RFC-4180 CSV Blob generator
- **Security Auditing:** `@firebase/eslint-plugin-security-rules`, `firebase-blueprint.json`, `security_spec.md`, `firestore.rules`

---

## Project Architecture

```text
/
├── firebase-blueprint.json      # Intermediate schema definition (entities + collections)
├── firebase-applet-config.json  # Firebase client configuration (auto-generated on setup)
├── firestore.rules              # Production hardened RBAC security rules
├── security_spec.md             # Security invariants & adversarial test payloads
├── index.html                   # Metadata + Google Fonts
└── src/
    ├── components/              # PublicLayout, PortalLayout, OnboardingModal, ErrorBoundary, UI primitives
    ├── contexts/                # AuthContext, ThemeContext, ToastContext
    ├── lib/                     # firebase.ts, types.ts, cbcs.ts, exports.ts, seedData.ts
    └── pages/
        ├── LandingPage.tsx      # Modern editorial home + interactive CBCS calculator
        ├── AboutPage.tsx        # University overview + BCA project credits
        ├── ContactPage.tsx      # Campus directory + Firestore inquiry form
        ├── LegalPages.tsx       # Terms & Conditions + Privacy Policy
        ├── AuthPage.tsx         # Google Sign-In split portal screen
        └── portal/              # Overview, Schedules, Subjects, Grading, Results, AdmitCard, Appeals, Analytics, Users, Messages
```

---

## Getting Started Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure Firebase:**
   Ensure `firebase-applet-config.json` points to your Firebase project with **Google Sign-In** enabled under Authentication and **Cloud Firestore** provisioned.
3. **Deploy Firestore Security Rules:**
   Deploy `firestore.rules` to your Firestore database (either via Firebase CLI `firebase deploy --only firestore:rules` or via AI Studio rules deployment).
4. **Run the development server:**
   ```bash
   npm run dev
   ```
5. **First Admin Sign-In & Sample Data:**
   Sign in with the configured administrator Google account, complete onboarding, and click **Load Sample University Data** on the Overview screen to populate sample subjects, exam schedules, grades, appeals, and notifications.

---

## Deploying to GitHub & Vercel

This repository includes `vercel.json` for SPA route rewrites (preventing 404 errors on `/portal`, `/about`, `/auth`, etc.) and `Cross-Origin-Opener-Policy: same-origin-allow-popups` so Firebase Google Sign-In popups function correctly.

1. **Fix `auth/unauthorized-domain` in Firebase Console (Required):**
   - Open **Firebase Console** → select your project (`giga-genre-mtpdm` or your own project).
   - Navigate to **Authentication → Settings → Authorized domains**.
   - Click **Add domain** and add your exact Vercel hostname (for example, `your-project.vercel.app`, and any custom domain you attach).
   - *(Note: Preview deployments have unique URLs—use your production domain or add preview domains if testing sign-in on previews.)*
2. **Enable Sign-In Providers:**
   - Under **Authentication → Sign-in method**, ensure both **Email/Password** and **Google** are enabled.
3. **Optional Environment Variables (if using your own Firebase project):**
   - Add `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, and `VITE_FIREBASE_DATABASE_ID` in **Vercel → Project Settings → Environment Variables**. When omitted, the app falls back to `firebase-applet-config.json`.

---

## Security Notes

- Personal email addresses are isolated inside `/users/{uid}` and readable only by the account owner or verified administrators.
- Faculty grading views read non-PII academic entries from `/studentDirectory/{uid}`.
- Students cannot self-promote to `admin`, edit grades, or read unpublished marksheets.
- Review and customize the bootstrapped administrator email in `firestore.rules` and `src/lib/types.ts` before deploying to a live institutional environment.
