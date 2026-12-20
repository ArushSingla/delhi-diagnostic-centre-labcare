# LabCare LIS — Enterprise Medical Laboratory & Diagnostic Management System

**LabCare LIS** is a production-ready, full-stack Laboratory Information System (LIS) and high-converting diagnostic booking platform built for pathology laboratories, diagnostic chains, clinics, and healthcare SaaS entrepreneurs.

Designed to be operated directly by a diagnostic centre or sold as a turnkey B2B SaaS product to diagnostic labs and hospital clinics.

---

## 🌟 Key Commercial & Revenue Features

### 1. Patient Experience & Booking Engine (High-Conversion)
- **Free Home Sample Collection Flow:** Doorstep collection booking with time slot picker (Morning Fasting 6:30 AM – 10:00 AM) and address/landmark capture.
- **Prescription Upload Lead Engine:** Patients can upload photos of handwritten doctor prescriptions (`/upload-prescription`). The admin desk receives instant notifications to convert leads into bookings within 15 minutes.
- **Curated High-Value Health Packages:** 6 pre-configured preventive checkup packages (Executive Full Body, Senior Citizen, Diabetic Care, Women's Hormone, Basic Vitals, Fever Profile) with visible savings badges (Save up to 64%).
- **Interactive Test Explorer:** Live search across 75+ laboratory investigations with category filters (Hematology, Biochemistry, Diabetes, Endocrinology, Serology, Clinical Pathology).
- **Payment Processing:** Integrated Razorpay checkout (UPI, Google Pay, PhonePe, Debit/Credit Cards, Net Banking) and Cash on Sample Collection (COD).
- **WhatsApp Quick Connect:** Floating, pulsing WhatsApp booking widget (`+91 93068 48671`) with pre-filled consultation messages.

### 2. Clinical Grade Pathology & Reporting
- **NABL ISO 15189:2012 Standard PDF Reports:** Pixel-perfect, two-color clinical PDF report generation featuring laboratory accreditation headers, demographic boxes, specimen barcode strings, and test observation tables.
- **Cryptographic QR Code Verification:** Embedded high-resolution QR code on every PDF linking directly to the online verification portal with 6-digit patient PIN privacy.
- **Dual Signatures:** Authenticated digital signature blocks for Senior Medical Laboratory Technologist and Consultant Pathologist (MD Pathology).
- **Abnormal Value Flagging:** Automatic color-coded indicator highlights (`▲ HIGH`, `▼ LOW`, `CRITICAL ALERT`) with pre-configured biological reference intervals.
- **Specimen Tube Barcode Generator:** Phlebotomy sticker previews color-coded by anticoagulant tube type (EDTA Purple, SST Gold, Fluoride Grey, Citrate Blue, Sterile Urine Cup).
- **AI Clinical Explainer & Chat:** Powered by Groq / OpenAI LLMs (`llama-3.3-70b-versatile` / `gpt-oss-120b`) explaining test parameters in clear, patient-friendly language with clinical disclaimers.

### 3. Lab Administration & Financial Operations
- **Executive Revenue Dashboard:** Real-time tracking of Today's Collections (₹), Monthly Revenue (₹), Total Turnover, Pending Tests, and 7-Day Revenue Trend charts.
- **Medical Tax Invoices (GSTIN Compliant):** 1-Click generation of official medical tax invoices and cash receipts under SAC code 999312 for patient insurance reimbursement and Section 80D tax claims.
- **1-Click Appointment to Report Conversion:** Convert booked appointments directly into laboratory reports with auto-populated patient details and tests.
- **Role-Based Access Control (RBAC):** Dedicated workspaces for Administrator, Lab Technicians, and Patients.

### 4. B2B SaaS Monitization Architecture ("Sell LabCare to Labs")
- **SaaS Pricing Showcase (`/pricing` / `/saas`):** Built-in three-tier subscription model:
  - **Starter Lab:** ₹1,999/mo (up to 500 reports/mo)
  - **Growth Diagnostic:** ₹4,499/mo (multi-tech, barcoded tubes, AI explanations)
  - **Enterprise Chain:** ₹8,999/mo (multi-centre, custom domain, white-label)
- **Lead Capture Form:** Diagnostic centre owners can register for live product demos and purchase software licenses directly.

---

## 🛠 Technology Stack

- **Frontend:** React 18, Vite, React Router v6, Lucide Icons, Modern Healthcare CSS Design System
- **Backend:** Node.js, Express, Multer (file uploads), PDFKit (clinical report & invoice generation), QRCode
- **Database:** PostgreSQL with Prisma ORM
- **Authentication:** JWT with bcrypt password hashing & role-based middleware
- **Payment Gateway:** Razorpay SDK (UPI, Cards, Netbanking)
- **AI Engine:** Groq API / OpenAI-compatible endpoint with intelligent medical fallbacks

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- PostgreSQL running locally on port 5432
- npm

### 1. Backend Setup
```bash
cd server
cp .env.example .env
```
Ensure your `DATABASE_URL` in `server/.env` points to your PostgreSQL instance:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/labcare"
JWT_SECRET="super-secret-jwt-key"
PORT=4000
CLIENT_ORIGIN="http://localhost:5173"
# Optional AI configuration for report explanations
AI_API_URL="https://api.groq.com/openai/v1/chat/completions"
GROQ_API_KEY="your-groq-api-key"
AI_MODEL="llama-3.3-70b-versatile"
```

Install dependencies, run migrations, and seed data:
```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run seed
npm run dev
```

### 2. Frontend Setup
In a new terminal:
```bash
cd client
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 👥 Demo User Credentials

| Role | Email | Password | Access Area |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@labcare.local` | `ChangeMe123!` | Executive Dashboard, Patients, Tests, All Appointments & Reports |
| **Lab Technologist** | `technician@labcare.local` | `ChangeMe123!` | Assigned Appointments, Result Entry, Barcodes |
| **Patient** | `patient@labcare.local` | `ChangeMe123!` | Health Trends, Published Reports, Online Booking, Invoices |

---

## 📄 License & Commercial Rights
All code is fully owned by the licensee and ready for commercial deployment, white-label branding, or resale as a diagnostic SaaS platform.
