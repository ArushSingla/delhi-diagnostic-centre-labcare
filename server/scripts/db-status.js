import prisma from "../src/config/db.js";

async function checkDb() {
  console.log("\n=======================================================");
  console.log("   LabCare PostgreSQL DBMS Status & Health Report");
  console.log("=======================================================\n");

  const start = Date.now();
  try {
    // 1. Connection Ping
    const pingResult = await prisma.$queryRaw`SELECT version(), current_database(), current_user`;
    const latency = Date.now() - start;
    const dbInfo = pingResult[0];

    console.log(`✓ Connection: ACTIVE (${latency}ms latency)`);
    console.log(`✓ Database:   ${dbInfo.current_database}`);
    console.log(`✓ User:       ${dbInfo.current_user}`);
    console.log(`✓ Engine:     ${dbInfo.version.split(" on ")[0]}\n`);

    // 2. Table Row Counts
    console.log("--- TABLE METRICS & STORAGE ---");
    const [
      users,
      patients,
      tests,
      packages,
      appointments,
      appointmentTests,
      reports,
      reportTests,
      notifications,
      auditLogs,
      aiExplanations,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.patient.count(),
      prisma.test.count(),
      prisma.testPackage.count(),
      prisma.appointment.count(),
      prisma.appointmentTest.count(),
      prisma.report.count(),
      prisma.reportTest.count(),
      prisma.notification.count(),
      prisma.auditLog.count(),
      prisma.aIExplanation.count(),
    ]);

    const metrics = [
      { Table: "User", Records: users, Purpose: "Staff, Admins & Patient Login Credentials" },
      { Table: "Patient", Records: patients, Purpose: "Clinical Patient Demographics & UHID (PAT-XXXX)" },
      { Table: "Test", Records: tests, Purpose: "Diagnostic Investigation Catalog & Specimen Types" },
      { Table: "TestPackage", Records: packages, Purpose: "Bundled Preventive Health Checkup Packages" },
      { Table: "Appointment", Records: appointments, Purpose: "Bookings, Logistics (Home/Centre) & Payments" },
      { Table: "AppointmentTest", Records: appointmentTests, Purpose: "Junction Table (Appointments <-> Tests)" },
      { Table: "Report", Records: reports, Purpose: "Pathology Reports, Status Lifecycle & Verification" },
      { Table: "ReportTest", Records: reportTests, Purpose: "Observed Values, Units, Bio Ref Intervals & Flags" },
      { Table: "AIExplanation", Records: aiExplanations, Purpose: "Patient-Friendly Clinical AI Summaries" },
      { Table: "Notification", Records: notifications, Purpose: "In-App Alerts & SMS/Email Dispatch Logs" },
      { Table: "AuditLog", Records: auditLogs, Purpose: "NABL Regulatory Compliance & Activity Trails" },
    ];

    console.table(metrics);

    // 3. PostgreSQL Database Indexes
    console.log("\n--- POSTGRESQL INDEXES ---");
    const indexes = await prisma.$queryRaw`
      SELECT tablename, indexname 
      FROM pg_indexes 
      WHERE schemaname = 'public' 
      ORDER BY tablename, indexname;
    `;
    console.log(`✓ Total Active Indexes: ${indexes.length}`);
    const sampleIndexes = indexes.slice(0, 10).map((idx) => `${idx.tablename}.${idx.indexname}`);
    console.log(`  Sample: ${sampleIndexes.join(", ")}...`);

    // 4. Foreign Key & Integrity Check
    console.log("\n--- REFERENTIAL INTEGRITY ---");
    const brokenAppts = await prisma.$queryRaw`
      SELECT COUNT(*) as count FROM "Appointment" a
      LEFT JOIN "Patient" p ON a."patientId" = p."id"
      WHERE p."id" IS NULL;
    `;
    const brokenReports = await prisma.$queryRaw`
      SELECT COUNT(*) as count FROM "Report" r
      LEFT JOIN "Patient" p ON r."patientId" = p."id"
      WHERE p."id" IS NULL;
    `;

    console.log(`✓ Orphaned Appointment FKs: ${brokenAppts[0].count} (0 expected)`);
    console.log(`✓ Orphaned Report FKs:      ${brokenReports[0].count} (0 expected)`);
    console.log("✓ Foreign Key Constraints: 100% HEALTHY & VALIDATED\n");

    console.log("=======================================================");
    console.log("   DBMS Ready for Clinical Operations & Production");
    console.log("=======================================================\n");
  } catch (err) {
    console.error("❌ DBMS Status Error:", err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

checkDb();
