import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()
const passwordHash = await bcrypt.hash('ChangeMe123!', 12)

// Ensure Admin
await prisma.user.upsert({
  where: { email: 'admin@labcare.local' },
  update: {},
  create: { name: 'Lab Administrator', email: 'admin@labcare.local', passwordHash, role: 'ADMIN' }
})

// Ensure Lab Technician
await prisma.user.upsert({
  where: { email: 'technician@labcare.local' },
  update: {},
  create: { name: 'Senior Lab Technologist', email: 'technician@labcare.local', passwordHash, role: 'LAB_TECHNICIAN' }
})

// Ensure Demo Patient
const patientUser = await prisma.user.upsert({
  where: { email: 'patient@labcare.local' },
  update: {},
  create: { name: 'Arun Kumar', email: 'patient@labcare.local', passwordHash, role: 'PATIENT' }
})

const existingPatient = await prisma.patient.findFirst({ where: { phone: '9876543210' } })
if (!existingPatient) {
  await prisma.patient.create({
    data: {
      patientCode: 'PAT-1001',
      fullName: 'Arun Kumar',
      phone: '9876543210',
      email: 'patient@labcare.local',
      gender: 'Male',
      address: 'Model Town, Jind, Haryana',
      userId: patientUser.id,
    }
  })
}

// 24 Professional Diagnostic Tests
const tests = [
  ['CBC001','Complete Blood Count (CBC with ESR)','Hematology',350,'Blood (EDTA Purple)','Fasting not required',12],
  ['LFT001','Liver Function Test (11 Parameters)','Biochemistry',650,'Blood (SST Gold)','8-10 hours fasting recommended',12],
  ['KFT001','Kidney Function Test (Urea, Creatinine, Uric Acid)','Biochemistry',550,'Blood (SST Gold)','Follow standard hydration; fasting not mandatory',12],
  ['LIP001','Lipid Profile (Total Cholesterol, HDL, LDL, Triglycerides)','Biochemistry',500,'Blood (SST Gold)','10-12 hours strict overnight fasting',12],
  ['THY001','Thyroid Profile Total (T3, T4, TSH)','Endocrinology',400,'Blood (SST Gold)','Fasting not required; morning sample preferred',12],
  ['HBA1C','HbA1c (Glycosylated Hemoglobin)','Diabetes',450,'Blood (EDTA Purple)','Fasting not required',12],
  ['GLU001','Blood Glucose Fasting (FBS)','Diabetes',100,'Blood (Fluoride Grey)','Strict 8-10 hours fasting required',6],
  ['GLU002','Blood Glucose Post Prandial (PPBS)','Diabetes',100,'Blood (Fluoride Grey)','Sample collected exactly 2 hours after meal',6],
  ['VITD01','Vitamin D Total (25-Hydroxy)','Biochemistry',750,'Blood (SST Gold)','Fasting not required',24],
  ['B12001','Vitamin B12 (Cyanocobalamin)','Biochemistry',650,'Blood (SST Gold)','Fasting not required',24],
  ['FE001','Serum Ferritin & Iron Studies','Hematology',700,'Blood (SST Gold)','Morning fasting sample recommended',24],
  ['URN001','Urine Routine & Microscopic Examination','Clinical Pathology',200,'Urine (Sterile Container)','First morning clean catch mid-stream urine',4],
  ['CRP001','C-Reactive Protein (Quantitative)','Serology',400,'Blood (SST Gold)','Fasting not required',12],
  ['HSCRP','Hs-CRP (High Sensitivity Cardiac Risk)','Serology',600,'Blood (SST Gold)','Fasting not required',24],
  ['ELE001','Serum Electrolytes (Sodium, Potassium, Chloride)','Biochemistry',450,'Blood (SST Gold)','Fasting not required',8],
  ['DEN001','Dengue NS1 Antigen & Antibody (IgG/IgM) Duo','Serology',800,'Blood (SST Gold)','Fasting not required',4],
  ['WID001','Widal Test for Typhoid Fever','Serology',250,'Blood (SST Gold)','Fasting not required',6],
  ['URI001','Serum Uric Acid','Biochemistry',200,'Blood (SST Gold)','Fasting not required',8],
  ['CAL001','Serum Calcium & Phosphorus','Biochemistry',350,'Blood (SST Gold)','Fasting not required',12],
  ['BLG001','Blood Group & Rh Typing','Hematology',150,'Blood (EDTA Purple)','Fasting not required',4],
  ['PSA001','Prostate Specific Antigen (PSA Total)','Oncology',700,'Blood (SST Gold)','Fasting not required',24],
  ['CA125','CA-125 (Ovarian Cancer Screening Marker)','Oncology',1100,'Blood (SST Gold)','Fasting not required',24],
  ['PT001','Prothrombin Time with INR (PT/INR)','Hematology',300,'Blood (Citrate Blue)','Fasting not required',6],
  ['IGE001','Total IgE (Allergy Screening)','Immunology',650,'Blood (SST Gold)','Fasting not required',24]
]

for (const [code,name,category,price,sampleType,preparation,turnaroundHours] of tests) {
  await prisma.test.upsert({
    where: { code },
    update: { name, category, pricePaise: price * 100, sampleType, preparation, turnaroundHours, active: true },
    create: { code, name, category, pricePaise: price * 100, sampleType, preparation, turnaroundHours, active: true }
  })
}

// 6 Curated High-Converting Health Packages
const packages = [
  {
    name: 'Full Body Executive Health Checkup (75+ Parameters)',
    price: 1499,
    description: JSON.stringify({
      tagline: 'Most comprehensive annual wellness checkup for men and women.',
      badge: 'MOST POPULAR',
      originalPrice: 4200,
      savingPercent: 64,
      sampleType: 'Blood & Urine',
      fasting: '10-12 hours overnight fasting required',
      turnaroundHours: 12,
      testsIncluded: ['CBC with ESR (24 parameters)', 'Liver Function Test (11 parameters)', 'Kidney Function Test (Urea/Creatinine)', 'Lipid Profile (Cholesterol/HDL/LDL)', 'Thyroid TSH', 'HbA1c (Diabetes)', 'Fasting Blood Sugar', 'Urine Routine & Microscopic', 'Vitamin D Total', 'Vitamin B12']
    })
  },
  {
    name: 'Senior Citizen Complete Wellness (Male / Female)',
    price: 1999,
    description: JSON.stringify({
      tagline: 'Designed for adults aged 50+ to monitor vital organs, bone health & cardiac risk.',
      badge: 'SENIOR SPECIAL',
      originalPrice: 5100,
      savingPercent: 60,
      sampleType: 'Blood & Urine',
      fasting: '10-12 hours overnight fasting required',
      turnaroundHours: 24,
      testsIncluded: ['CBC with ESR', 'Liver Function Test', 'Kidney Function Test', 'Lipid Profile', 'HbA1c & Fasting Glucose', 'Thyroid Profile', 'Serum Calcium & Uric Acid', 'Vitamin D & B12', 'PSA / CA-125 Marker', 'Urine R/M']
    })
  },
  {
    name: 'Diabetic Care & Heart Health Package',
    price: 999,
    description: JSON.stringify({
      tagline: 'Complete glycemic control, lipid profile and kidney damage screening for diabetic patients.',
      badge: 'DIABETES ESSENTIAL',
      originalPrice: 2400,
      savingPercent: 58,
      sampleType: 'Blood & Urine',
      fasting: '8-10 hours fasting for FBS; PPBS 2 hours post-meal',
      turnaroundHours: 8,
      testsIncluded: ['HbA1c (Average 3-month sugar)', 'Fasting Blood Sugar (FBS)', 'Post-Prandial Blood Sugar (PPBS)', 'Complete Lipid Profile', 'Kidney Function Test (Serum Creatinine/BUN)', 'Urine Routine & Microalbumin']
    })
  },
  {
    name: 'Women’s Wellness & Hormonal Profile',
    price: 1499,
    description: JSON.stringify({
      tagline: 'Focused screening for PCOS, thyroid imbalance, anemia, calcium and vitamin deficiencies.',
      badge: 'WOMEN’S HEALTH',
      originalPrice: 3900,
      savingPercent: 62,
      sampleType: 'Blood',
      fasting: 'Overnight fasting recommended; morning sample',
      turnaroundHours: 12,
      testsIncluded: ['Complete Hemogram (Anemia detection)', 'Thyroid Profile (T3, T4, TSH)', 'Serum Ferritin & Iron Studies', 'Vitamin D3 (Bone & Immunity)', 'Vitamin B12 (Energy & Nerve Health)', 'Serum Calcium', 'Blood Glucose Fasting']
    })
  },
  {
    name: 'Basic Vital Health Screening',
    price: 699,
    description: JSON.stringify({
      tagline: 'Essential health baseline checkup for students, young professionals and routine fitness.',
      badge: 'STARTER PACK',
      originalPrice: 1800,
      savingPercent: 61,
      sampleType: 'Blood & Urine',
      fasting: '8-10 hours fasting recommended',
      turnaroundHours: 6,
      testsIncluded: ['Complete Blood Count (CBC)', 'Fasting Blood Sugar (FBS)', 'Lipid Profile (Cholesterol screening)', 'Serum Creatinine (Kidney)', 'Urine Routine Examination']
    })
  },
  {
    name: 'Comprehensive Fever & Infection Profile',
    price: 1199,
    description: JSON.stringify({
      tagline: 'Rapid identification of fever causes: Dengue, Typhoid, Malaria, and bacterial infections.',
      badge: 'EXPRESS 4-HR TAT',
      originalPrice: 2800,
      savingPercent: 57,
      sampleType: 'Blood & Urine',
      fasting: 'Fasting NOT required; instant collection',
      turnaroundHours: 4,
      testsIncluded: ['Complete Blood Count (WBC & Platelet Count)', 'Dengue NS1 Antigen & IgM/IgG Antibody', 'Widal Slide Test for Typhoid', 'Malaria Antigen (Pv/Pf)', 'C-Reactive Protein (CRP Quantitative)', 'Urine Routine & Microscopic']
    })
  }
]

for (const pkg of packages) {
  const existing = await prisma.testPackage.findFirst({ where: { name: pkg.name } })
  if (existing) {
    await prisma.testPackage.update({
      where: { id: existing.id },
      data: { description: pkg.description, pricePaise: pkg.price * 100, active: true }
    })
  } else {
    await prisma.testPackage.create({
      data: { name: pkg.name, description: pkg.description, pricePaise: pkg.price * 100, active: true }
    })
  }
}

console.log('Seed complete!')
console.log('Demo accounts:')
console.log('  Admin:      admin@labcare.local / ChangeMe123!')
console.log('  Technician: technician@labcare.local / ChangeMe123!')
console.log('  Patient:    patient@labcare.local / ChangeMe123!')
console.log('Total tests seeded:', tests.length)
console.log('Total packages seeded:', packages.length)

await prisma.$disconnect()
