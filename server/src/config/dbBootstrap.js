import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import prisma from "./db.js";
import { uploadDir, prescriptionsDir, reportsDir } from "../middleware/upload.js";

/**
 * Ensures all required file upload directories exist on disk
 */
export function ensureStorageDirectories() {
  const dirs = [uploadDir, prescriptionsDir, reportsDir];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

/**
 * Core tests seed list
 */
const DEFAULT_TESTS = [
  ['CBC001', 'Complete Blood Count (CBC with ESR)', 'Hematology', 350, 'Blood (EDTA Purple)', 'Fasting not required', 12],
  ['LFT001', 'Liver Function Test (11 Parameters)', 'Biochemistry', 650, 'Blood (SST Gold)', '8-10 hours fasting recommended', 12],
  ['KFT001', 'Kidney Function Test (Urea, Creatinine, Uric Acid)', 'Biochemistry', 550, 'Blood (SST Gold)', 'Hydration recommended', 12],
  ['LIP001', 'Lipid Profile (Total Cholesterol, HDL, LDL, Triglycerides)', 'Biochemistry', 500, 'Blood (SST Gold)', '10-12 hours fasting', 12],
  ['THY001', 'Thyroid Profile Total (T3, T4, TSH)', 'Endocrinology', 400, 'Blood (SST Gold)', 'Fasting not required', 12],
  ['HBA1C', 'HbA1c (Glycosylated Hemoglobin)', 'Diabetes', 450, 'Blood (EDTA Purple)', 'Fasting not required', 12],
  ['GLU001', 'Blood Glucose Fasting (FBS)', 'Diabetes', 100, 'Blood (Fluoride Grey)', 'Strict 8-10 hours fasting required', 6],
  ['GLU002', 'Blood Glucose Post Prandial (PPBS)', 'Diabetes', 100, 'Blood (Fluoride Grey)', '2 hours after meal', 6],
  ['VITD01', 'Vitamin D Total (25-Hydroxy)', 'Biochemistry', 750, 'Blood (SST Gold)', 'Fasting not required', 24],
  ['B12001', 'Vitamin B12 (Cyanocobalamin)', 'Biochemistry', 650, 'Blood (SST Gold)', 'Fasting not required', 24],
  ['FE001', 'Serum Ferritin & Iron Studies', 'Hematology', 700, 'Blood (SST Gold)', 'Morning sample recommended', 24],
  ['URN001', 'Urine Routine & Microscopic Examination', 'Clinical Pathology', 200, 'Urine (Sterile Container)', 'Clean catch mid-stream', 4],
  ['CRP001', 'C-Reactive Protein (Quantitative)', 'Serology', 400, 'Blood (SST Gold)', 'Fasting not required', 12],
  ['HSCRP', 'Hs-CRP (High Sensitivity Cardiac Risk)', 'Serology', 600, 'Blood (SST Gold)', 'Fasting not required', 24],
  ['ELE001', 'Serum Electrolytes (Sodium, Potassium, Chloride)', 'Biochemistry', 450, 'Blood (SST Gold)', 'Fasting not required', 8],
  ['DEN001', 'Dengue NS1 Antigen & Antibody (IgG/IgM) Duo', 'Serology', 800, 'Blood (SST Gold)', 'Fasting not required', 4],
  ['WID001', 'Widal Test for Typhoid Fever', 'Serology', 250, 'Blood (SST Gold)', 'Fasting not required', 6],
  ['URI001', 'Serum Uric Acid', 'Biochemistry', 200, 'Blood (SST Gold)', 'Fasting not required', 8],
  ['CAL001', 'Serum Calcium & Phosphorus', 'Biochemistry', 350, 'Blood (SST Gold)', 'Fasting not required', 12],
  ['BLG001', 'Blood Group & Rh Typing', 'Hematology', 150, 'Blood (EDTA Purple)', 'Fasting not required', 4],
  ['PSA001', 'Prostate Specific Antigen (PSA Total)', 'Oncology', 700, 'Blood (SST Gold)', 'Fasting not required', 24],
  ['CA125', 'CA-125 (Ovarian Cancer Marker)', 'Oncology', 1100, 'Blood (SST Gold)', 'Fasting not required', 24],
  ['PT001', 'Prothrombin Time with INR (PT/INR)', 'Hematology', 300, 'Blood (Citrate Blue)', 'Fasting not required', 6],
  ['IGE001', 'Total IgE (Allergy Screening)', 'Immunology', 650, 'Blood (SST Gold)', 'Fasting not required', 24],
];

/**
 * Core packages seed list
 */
const DEFAULT_PACKAGES = [
  {
    name: "Full Body Executive Health Checkup (75+ Parameters)",
    pricePaise: 149900,
    description: JSON.stringify({
      tagline: "Most comprehensive annual wellness checkup for men and women.",
      badge: "MOST POPULAR",
      originalPrice: 4200,
      savingPercent: 64,
      sampleType: "Blood & Urine",
      fasting: "10-12 hours overnight fasting required",
      turnaroundHours: 12,
      testsIncluded: [
        "CBC with ESR (24 parameters)",
        "Liver Function Test (11 parameters)",
        "Kidney Function Test (Urea/Creatinine)",
        "Lipid Profile (Cholesterol/HDL/LDL)",
        "Thyroid TSH",
        "HbA1c (Diabetes)",
        "Fasting Blood Sugar",
        "Urine Routine & Microscopic",
        "Vitamin D Total",
        "Vitamin B12",
      ],
    }),
  },
  {
    name: "Senior Citizen Complete Wellness (Male / Female)",
    pricePaise: 199900,
    description: JSON.stringify({
      tagline: "Designed for adults aged 50+ to monitor vital organs, bone health & cardiac risk.",
      badge: "SENIOR SPECIAL",
      originalPrice: 5100,
      savingPercent: 61,
      sampleType: "Blood & Urine",
      fasting: "10-12 hours overnight fasting required",
      turnaroundHours: 12,
      testsIncluded: [
        "CBC with ESR",
        "Complete Lipid Profile",
        "Liver & Kidney Profiles",
        "HbA1c & Fasting Glucose",
        "Serum Calcium & Phosphorus",
        "Serum Electrolytes",
        "Uric Acid (Gout)",
        "Vitamin D3 & B12",
        "Urine Routine",
      ],
    }),
  },
  {
    name: "Women's Wellness & Hormonal Profile",
    pricePaise: 149900,
    description: JSON.stringify({
      tagline: "Tailored for women covering thyroid, anemia, bone health & vital organ wellness.",
      badge: "WOMEN'S HEALTH",
      originalPrice: 3800,
      savingPercent: 60,
      sampleType: "Blood & Urine",
      fasting: "10-12 hours overnight fasting recommended",
      turnaroundHours: 12,
      testsIncluded: [
        "Complete Blood Count with ESR",
        "Thyroid Profile Total (T3, T4, TSH)",
        "Serum Ferritin & Iron Studies",
        "Vitamin D3 & Vitamin B12",
        "Calcium & Phosphorus",
        "Blood Sugar Fasting",
        "Urine Routine & Microscopic",
      ],
    }),
  },
  {
    name: "Diabetic Care & Heart Health Package",
    pricePaise: 99900,
    description: JSON.stringify({
      tagline: "Targeted monitoring for diabetic patients & cardiovascular risk assessment.",
      badge: "DIABETES ESSENTIAL",
      originalPrice: 2400,
      savingPercent: 58,
      sampleType: "Blood & Urine",
      fasting: "Strict 10-12 hours overnight fasting required",
      turnaroundHours: 8,
      testsIncluded: [
        "HbA1c (Glycosylated Hemoglobin)",
        "Blood Glucose Fasting (FBS)",
        "Blood Glucose Post Prandial (PPBS)",
        "Complete Lipid Profile",
        "Kidney Function Test (Serum Creatinine/Urea)",
        "Urine Microalbumin",
      ],
    }),
  },
  {
    name: "Basic Vital Health Screening",
    pricePaise: 69900,
    description: JSON.stringify({
      tagline: "Essential starter health panel to check blood counts, blood sugar and urine.",
      badge: "DOCTOR CHOICE",
      originalPrice: 1550,
      savingPercent: 55,
      sampleType: "Blood & Urine",
      fasting: "8-10 hours fasting recommended",
      turnaroundHours: 6,
      testsIncluded: [
        "Complete Blood Count (CBC)",
        "Fasting Blood Sugar",
        "Urine Routine & Microscopic",
      ],
    }),
  },
  {
    name: "Comprehensive Fever & Infection Profile",
    pricePaise: 119900,
    description: JSON.stringify({
      tagline: "Same-day rapid diagnosis for acute fever, dengue, malaria and typhoid.",
      badge: "EXPRESS 4-HR TAT",
      originalPrice: 2600,
      savingPercent: 54,
      sampleType: "Blood & Urine",
      fasting: "Fasting NOT required",
      turnaroundHours: 4,
      testsIncluded: [
        "CBC with Platelet Count & ESR",
        "Dengue NS1 Antigen & IgG/IgM Antibodies",
        "Widal Test for Typhoid Fever",
        "Malarial Parasite (Card + Smear)",
        "Urine Routine & Microscopic",
        "Serum CRP (Inflammation Marker)",
      ],
    }),
  },
];

/**
 * Self-healing bootstrap: validates database connection and seeds defaults if empty
 */
export async function bootstrapDatabase() {
  try {
    ensureStorageDirectories();

    // Verify DB connectivity
    await prisma.$queryRaw`SELECT 1`;

    // Ensure default Admin (never auto-seed hardcoded passwords in production)
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    if (adminCount === 0) {
      const adminPassword =
        process.env.ADMIN_BOOTSTRAP_PASSWORD ||
        (process.env.NODE_ENV === "production" ? "" : "ChangeMe123!");
      if (adminPassword) {
        const passwordHash = await bcrypt.hash(adminPassword, 12);
        await prisma.user.create({
          data: {
            name: "Lab Administrator",
            email: process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@labcare.local",
            passwordHash,
            role: "ADMIN",
          },
        });
        console.log("✓ Initialized default Administrator account.");
      } else {
        console.warn("⚠️ No ADMIN user found. Set ADMIN_BOOTSTRAP_PASSWORD to create one safely.");
      }
    }

    // Ensure default Technician (never auto-seed hardcoded passwords in production)
    const techCount = await prisma.user.count({ where: { role: "LAB_TECHNICIAN" } });
    if (techCount === 0) {
      const techPassword =
        process.env.TECH_BOOTSTRAP_PASSWORD ||
        (process.env.NODE_ENV === "production" ? "" : "ChangeMe123!");
      if (techPassword) {
        const passwordHash = await bcrypt.hash(techPassword, 12);
        await prisma.user.create({
          data: {
            name: "Senior Lab Technologist",
            email: process.env.TECH_BOOTSTRAP_EMAIL || "technician@labcare.local",
            passwordHash,
            role: "LAB_TECHNICIAN",
          },
        });
        console.log("✓ Initialized default Technician account.");
      } else {
        console.warn("⚠️ No LAB_TECHNICIAN user found. Set TECH_BOOTSTRAP_PASSWORD to create one safely.");
      }
    }

    // Ensure Diagnostic Tests catalogue
    const testCount = await prisma.test.count();
    if (testCount < DEFAULT_TESTS.length) {
      for (const [code, name, category, price, sampleType, preparation, turnaroundHours] of DEFAULT_TESTS) {
        await prisma.test.upsert({
          where: { code },
          update: { name, category, pricePaise: price * 100, sampleType, preparation, turnaroundHours, active: true },
          create: { code, name, category, pricePaise: price * 100, sampleType, preparation, turnaroundHours, active: true },
        });
      }
      console.log(`✓ Synchronized ${DEFAULT_TESTS.length} diagnostic tests catalogue.`);
    }

    // Ensure Diagnostic Packages catalogue
    const pkgCount = await prisma.testPackage.count();
    if (pkgCount < DEFAULT_PACKAGES.length) {
      for (const pkg of DEFAULT_PACKAGES) {
        const existing = await prisma.testPackage.findFirst({ where: { name: pkg.name } });
        if (!existing) {
          await prisma.testPackage.create({ data: pkg });
        }
      }
      console.log(`✓ Synchronized ${DEFAULT_PACKAGES.length} diagnostic packages catalogue.`);
    }

    return { success: true };
  } catch (err) {
    console.warn("⚠️ Database bootstrap warning (can be ignored if DB migration is running):", err.message);
    return { success: false, error: err.message };
  }
}
