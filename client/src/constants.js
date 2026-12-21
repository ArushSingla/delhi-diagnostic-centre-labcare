export const LAB_INFO = {
  name: "Delhi Diagnostic Centre",
  fullName: "Delhi Diagnostic Centre & Research Laboratory",
  tagline: "Precision Diagnostics · Caring Service · Uncompromised Accuracy",
  address: "Shop No. 25, Gohana Road, near Bal Bhawan, Rani Talab, Jind, Haryana 126102",
  city: "Jind, Haryana",
  phone: "+91 93068 48671",
  phoneClean: "919306848671",
  email: "care@delhilab.in",
  reportsEmail: "reports@delhilab.in",
  website: "www.delhilab.in",
  gstin: "06AAACD1234F1Z5",
  regNo: "DL/LAB/2024/9912",
  accreditation: "NABL ISO 15189:2012 Compliant · ICMR Approved Lab",
  hoursWeekday: "Monday – Saturday: 6:30 AM – 8:30 PM",
  hoursSunday: "Sunday: 7:00 AM – 2:00 PM (Home Collection Active)",
  pathologist: "Dr. S. K. Sharma, MBBS, MD (Pathology)",
  pathologistReg: "MCI-49210 (Consultant Pathologist, Ex-AIIMS)",
  pathologistPhoto: "", // Save photo as public/pathologist.jpg and set "/pathologist.jpg"
  technologist: "Pooja Verma, M.Sc (MLT)",
};

export const TUBE_GUIDE = {
  "Blood (EDTA Purple)": { color: "#6d28d9", bg: "#f5f3ff", border: "#ddd6fe", tube: "Purple Top (EDTA)", desc: "Whole blood for CBC, HbA1c, Blood Group" },
  "Blood (SST Gold)": { color: "#b45309", bg: "#fffbeb", border: "#fde68a", tube: "Gold/Yellow Top (SST)", desc: "Clot activator & gel for Biochemistry, LFT, KFT, Lipid, Thyroid, Vitamins" },
  "Blood (Fluoride Grey)": { color: "#475569", bg: "#f1f5f9", border: "#cbd5e1", tube: "Grey Top (Fluoride)", desc: "Glycolysis inhibitor for Blood Glucose (FBS / PPBS)" },
  "Blood (Citrate Blue)": { color: "#1d4ed8", bg: "#eff6ff", border: "#bfdbfe", tube: "Light Blue Top (Citrate)", desc: "Sodium citrate for Coagulation, PT/INR" },
  "Urine (Sterile Container)": { color: "#0d9488", bg: "#f0fdfa", border: "#99f6e4", tube: "Sterile Cup (Midstream)", desc: "Urine Routine & Microscopic Examination" },
};

export const TEST_DEFAULTS = {
  CBC001: { unit: "g/dL", range: "13.0 - 17.0 (M) / 12.0 - 15.0 (F)", normalLow: 13.0, normalHigh: 17.0 },
  GLU001: { unit: "mg/dL", range: "70.0 - 99.0 (Fasting)", normalLow: 70.0, normalHigh: 99.0 },
  GLU002: { unit: "mg/dL", range: "70.0 - 140.0 (Post Prandial)", normalLow: 70.0, normalHigh: 140.0 },
  HBA1C: { unit: "%", range: "< 5.7 (Normal) / 5.7 - 6.4 (Prediabetes)", normalLow: 4.0, normalHigh: 5.7 },
  LFT001: { unit: "mg/dL", range: "Total Bilirubin: 0.2 - 1.2", normalLow: 0.2, normalHigh: 1.2 },
  KFT001: { unit: "mg/dL", range: "Creatinine: 0.6 - 1.2 / Urea: 15 - 45", normalLow: 0.6, normalHigh: 1.2 },
  LIP001: { unit: "mg/dL", range: "Cholesterol: < 200 / Triglycerides: < 150", normalLow: 100, normalHigh: 200 },
  THY001: { unit: "uIU/mL", range: "TSH: 0.35 - 4.94", normalLow: 0.35, normalHigh: 4.94 },
  VITD01: { unit: "ng/mL", range: "30.0 - 100.0 (Sufficient)", normalLow: 30.0, normalHigh: 100.0 },
  B12001: { unit: "pg/mL", range: "211 - 911", normalLow: 211, normalHigh: 911 },
  FE001: { unit: "ng/mL", range: "20.0 - 250.0 (M) / 10.0 - 150.0 (F)", normalLow: 20, normalHigh: 250 },
  URN001: { unit: "/hpf", range: "Pus Cells: 0 - 5 / RBCs: Nil", normalLow: 0, normalHigh: 5 },
  CRP001: { unit: "mg/L", range: "< 6.0 (Normal)", normalLow: 0, normalHigh: 6.0 },
  HSCRP: { unit: "mg/L", range: "< 1.0 (Low Cardiovascular Risk)", normalLow: 0, normalHigh: 1.0 },
  ELE001: { unit: "mEq/L", range: "Na: 136 - 145 / K: 3.5 - 5.1", normalLow: 136, normalHigh: 145 },
  URI001: { unit: "mg/dL", range: "3.5 - 7.2 (M) / 2.6 - 6.0 (F)", normalLow: 3.5, normalHigh: 7.2 },
  CAL001: { unit: "mg/dL", range: "8.5 - 10.5", normalLow: 8.5, normalHigh: 10.5 },
  PSA001: { unit: "ng/mL", range: "< 4.0", normalLow: 0, normalHigh: 4.0 },
  PT001: { unit: "INR", range: "0.8 - 1.2", normalLow: 0.8, normalHigh: 1.2 },
};

export const VERIFIED_REVIEWS = [
  {
    id: 1,
    name: "Rajeshwar Sharma",
    location: "Urban Estate, Jind",
    rating: 5,
    test: "Full Body Executive Checkup",
    date: "November 2026",
    comment: "Extremely impressed with their home sample collection. The phlebotomist reached at 6:45 AM sharp with sterile vacuum tubes. Received digital reports on WhatsApp by 5:30 PM with clear doctor-verified ranges. Truly hospital quality at half the price.",
  },
  {
    id: 2,
    name: "Dr. Meenakshi Gupta",
    location: "Consultant Physician, Jind",
    rating: 5,
    test: "Clinical Pathology Partner",
    date: "October 2026",
    comment: "As a practicing clinician, accuracy is paramount. Delhi Lab's automated biochemistry and hematology analyzers match AIIMS and CMC Vellore reference standards. The QR-code authenticated PDF report prevents tampering. Highly recommended.",
  },
  {
    id: 3,
    name: "Vikas Dhillon",
    location: "Gohana Road, Jind",
    rating: 5,
    test: "Diabetes Care & HbA1c Package",
    date: "November 2026",
    comment: "I get my elderly father's blood tests done every 3 months. Booking home sample collection through their website was so convenient—the phlebotomist arrived right on time at 7 AM with sterile vacutainers and painless sampling. Excellent patient support.",
  },
  {
    id: 4,
    name: "Sunita Rani",
    location: "Model Town, Jind",
    rating: 5,
    test: "Thyroid & Vitamin D Profile",
    date: "October 2026",
    comment: "Painless blood draw! I am usually very anxious about needles, but the technician was gentle and used ultra-fine pediatric needles. The AI explanation on the patient portal helped me understand what Vitamin D deficiency meant before seeing my doctor.",
  },
  {
    id: 5,
    name: "Amit Singhal",
    location: "Rani Talab, Jind",
    rating: 5,
    test: "Fever & Dengue Duo Panel",
    date: "September 2026",
    comment: "When my son had high fever, Delhi Lab gave CBC platelet count and Dengue NS1 report in under 3 hours. Rapid turnaround time literally saved us from hospital admission panic. Grateful for their 24x7 helpline.",
  },
];

export const GALLERY_DATA = [
  {
    title: "Fully Automated Biochemistry Analyzer",
    category: "High-Throughput Clinical Testing",
    specs: "Processes 400 photometric tests/hour with refrigerated onboard reagents and dual-wavelength spectrophotometry for LFT, KFT, and Lipid Profile.",
  },
  {
    title: "5-Part Automated Hematology Cell Counter",
    category: "Automated Hemogram & CBC",
    specs: "Laser flow cytometry for complete 24-parameter hemogram, absolute eosinophil & neutrophil counts, and automated platelet histogram analysis.",
  },
  {
    title: "Cold-Chain Sample Transport System",
    category: "Phlebotomy Safety",
    specs: "Validated 2°C to 8°C temperature-monitored vacuum containers preserving enzyme and blood cell integrity from patient home to laboratory centrifuge.",
  },
  {
    title: "Sterile Phlebotomy Lounge",
    category: "Patient Comfort",
    specs: "Ergonomic blood collection recliners, single-use BD Vacutainer® safety needles, hand hygiene stations, and private sample booths.",
  },
  {
    title: "Molecular & Hormonal Chemiluminescence",
    category: "Thyroid & Tumor Markers",
    specs: "Advanced CLIA analyzer for sub-picogram detection of Thyroid hormones (TSH, FT3, FT4), Vitamin D3, Vitamin B12, and cancer biomarkers.",
  },
  {
    title: "Digital Pathology Reporting & Verification Workstation",
    category: "Quality Assurance",
    specs: "Dual-monitor reporting desk where Consultant Pathologist reviews internal quality controls (IQC) and applies cryptographic digital signatures.",
  },
];

export const FAQ_DATA = [
  {
    q: "How do I prepare for fasting blood tests?",
    a: "Fasting tests (such as Fasting Blood Sugar, Lipid Profile, and Full Body Checkup) require 8 to 12 hours of overnight fasting. You may drink plain water to stay hydrated. Avoid tea, coffee, milk, smoking, or medications unless explicitly directed by your clinician.",
  },
  {
    q: "How does Home Sample Collection work in Jind?",
    a: "You can book home collection online or on WhatsApp (+91 93068 48671). Select your preferred morning time slot (starting 6:30 AM). A certified phlebotomist visits your address wearing sterile PPE, collects samples using single-use vacutainers, and provides an instant digital receipt. Home collection is FREE for orders above ₹500.",
  },
  {
    q: "How do I book a home blood sample collection in Jind?",
    a: "Click 'Book a Test' or 'Book on WhatsApp' (+91 93068 48671). Select your desired tests or preventive checkup package, choose your preferred morning time slot, and enter your address. A certified phlebotomist visits with sterile single-use vacutainers for painless home collection.",
  },
  {
    q: "When and how will I receive my diagnostic report?",
    a: "Routine blood tests (CBC, Glucose, Urine) are reported within 4 to 8 hours. Comprehensive profiles (LFT, KFT, Thyroid, Lipid) are ready the same evening. You receive an automated SMS & WhatsApp notification with a direct link, and can also download the official PDF from the Patient Portal.",
  },
  {
    q: "How does QR-Code authenticity verification protect my report?",
    a: "Every printed or downloaded report contains a unique cryptographic QR code. Anyone (including hospitals or visa authorities) can scan this code with a smartphone camera to verify that the report was issued directly by Delhi Diagnostic Centre. A 6-digit patient PIN protects your privacy.",
  },
  {
    q: "Are test charges eligible for Tax Savings and Medical Insurance?",
    a: "Yes! Diagnostic tests are eligible for tax deduction under Section 80D of the Indian Income Tax Act (Preventive Health Checkup up to ₹5,000). Every bill from Delhi Lab includes our GSTIN (06AAACD1234F1Z5) and official SAC code 999312 for insurance reimbursement claims.",
  },
  {
    q: "Can I book tests for my family members under one account?",
    a: "Yes. You can book tests for your parents, spouse, or children using your primary phone number. Each family member gets their own unique Patient ID (UHID) and separate report history.",
  },
  {
    q: "What payment methods are accepted?",
    a: "We accept UPI (Google Pay, PhonePe, Paytm, BHIM), Debit & Credit Cards (Visa, MasterCard, RuPay), Net Banking, and Cash on Home Collection (COD). An official receipt is issued instantly.",
  },
];

export const SAAS_PLANS = [
  {
    name: "Starter Lab",
    target: "Single Diagnostic Centre or Clinic",
    priceMonthly: 1999,
    priceYearly: 19990,
    features: [
      "Up to 500 Patient Reports / month",
      "Online Patient Booking Portal",
      "NABL-Style PDF Report Generator",
      "QR Code Verification & PIN Protection",
      "Doctor Referral Commission Tracker",
      "SMS & WhatsApp Notification Ready",
      "GST Billing & Tax Invoices",
    ],
    badge: "STARTER",
  },
  {
    name: "Growth Diagnostic",
    target: "Busy Pathology Lab with Phlebotomy Team",
    priceMonthly: 4499,
    priceYearly: 44990,
    popular: true,
    features: [
      "Unlimited Monthly Reports & Patients",
      "Multi-Role Access (Admin, Technicians, Reception)",
      "Home Collection Slot Management & GPS Address",
      "Online Test & Package Booking with WhatsApp Dispatch",
      "AI Clinical Report Explanation & Patient Chat",
      "Barcoded Tube Stickers (EDTA, SST, Fluoride)",
      "Automated Normal Range & Critical Value Alerts",
      "Daily Financial & Revenue Analytics Dashboard",
    ],
    badge: "MOST POPULAR",
  },
  {
    name: "Enterprise Chain",
    target: "Multi-Centre Diagnostic Chain or Hospital LIS",
    priceMonthly: 8999,
    priceYearly: 89990,
    features: [
      "Everything in Growth Diagnostic",
      "Multi-Branch Centralized Administration",
      "Custom Domain & White-Label Branding",
      "Bidirectional Analyzer Machine Interfacing (HL7/ASTM)",
      "Doctor B2B Referral Payout Statements",
      "Dedicated PostgreSQL Cloud Database",
      "Priority 24x7 WhatsApp & Phone Support",
    ],
    badge: "ENTERPRISE",
  },
];
