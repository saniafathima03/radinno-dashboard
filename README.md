# Radinno Labs — Controller Board Test Portal & Admin Dashboard

A responsive two-portal web application for **Radinno Labs** built with **React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts, Firebase Authentication, and Cloud Firestore** (designed for the free **Spark plan** — zero Cloud Functions).

---

## Portals & Features

### 1. Operator / User Portal (`/`, `/login`, `/signup`, `/review`, `/review/:productId`)
- **Account Creation & Login**: Operators sign up with **Full Name**, **Username**, **Phone Number or Email**, and **Password** (no email verification or approval wait). Sign in using **Username, Phone Number, or Email** + **Password**. No admin links are shown in the user portal.
- **Operator Dashboard (`/`)**: Live summary cards showing **Products Listed**, **Reviewed by You**, **Tests Passed**, and **Tests Failed**, plus pending products ready for review and recent submissions.
- **Review Products (`/review` & `/review/:productId`)**: Operators view every product listed by Admin, click any product to open its inspection page, mark **PASS** or **FAIL** (with optional telemetry inputs), and submit — updating both the operator dashboard and the admin panel in real time.

### 2. Administrator Verification Console (`/admin`)
- **Separate Admin Login (`/admin`)**: Opens the admin portal upon verifying an active `admin` account.
- **Verification Dashboard (`/admin/dashboard`)**:
  - Period filter (`Day`, `Week` [default], `Month`, `Year`, `Custom` date range).
  - KPI cards & Recharts visualizations reading strictly from `companies/radinno-labs/stats/{YYYY-MM-DD}` via real-time `onSnapshot`.
  - Paginated (25 rows/page), sortable, filterable, searchable test records table with CSV export (`Export to CSV`).
- **Products Management (`/admin/products`)**:
  - Add new products (**Product Name** and **Serial Number** required; QR/barcode, batch number, HW/FW versions, board status, and notes optional).
  - **Download Sample CSV** template (compatible with Excel & Google Sheets) and **Bulk Upload CSV** to import 15+ products at once.
  - **Add 20 Random Products** / **Add 50 Random Products** buttons for instant sample product population, plus real-time review status tracking (`Pending Review` / `PASS` / `FAIL`).
- **Board Detail & History (`/admin/boards/:serialNumber`)**: Full telemetry, station name, operator attribution, and board test history.
- **Users (`/admin/users`)**: View all operator and admin accounts, promote/demote roles, and enable/disable accounts.
- **Test Stations (`/admin/stations`)**: Add Radinno Labs test benches and toggle active/disabled state.
- **Demo Tools (`/admin/demo`)**: Generate 500 realistic 12-month demo tests + 3 stations + 50 random demo products + matching daily stats for Radinno Labs, or simulate single live tests.

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```
*(In Windows PowerShell if script execution policy blocks `npm.ps1`, use `npm.cmd`.)*

### 2. Configure `.env`
Copy `.env.example` to `.env` and populate your Firebase project values:
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### 3. Run Locally
```bash
npm run dev
```
- **User Portal**: `http://localhost:5173/`
- **Admin Login**: `http://localhost:5173/admin`

### 4. Bootstrap First Admin Account (Spark Plan)
1. Create an account via `/signup` (using an email or username) or create a user in **Firebase Console → Authentication**.
2. In **Firebase Console → Firestore Database → `users/{your-uid}`**, set:
   - `role`: `"admin"`
   - `status`: `"active"`
   - `companyId`: `"radinno-labs"`
3. Sign in at `http://localhost:5173/admin`.

---

## Deploying `firestore.rules`

```bash
npx firebase-tools login
npx firebase-tools use test-dashboard-f7b7b
npx firebase-tools deploy --only firestore:rules
```

*(Or paste [firestore.rules](firestore.rules) into **Firebase Console → Firestore Database → Rules** and click **Publish**.)*

---

## Build & Rules Tests

- **Production build**: `npm run build`
- **Firestore security rules tests** (requires Java + Firebase Emulator): `npm run test:rules`
