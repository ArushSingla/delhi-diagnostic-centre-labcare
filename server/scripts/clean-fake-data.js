import prisma from "../src/config/db.js";

async function cleanFakeData() {
  console.log("\n=======================================================");
  console.log("   LabCare Database: Cleaning Fake & Test User Data");
  console.log("=======================================================\n");

  try {
    // 1. Find all fake/test patients
    const fakePatients = await prisma.patient.findMany({
      where: {
        OR: [
          { email: "patient@labcare.local" },
          { email: "verify.patient@labcare.local" },
          { fullName: { contains: "Test Verification" } },
          { fullName: "Arun Kumar" },
          { fullName: "Rohit Sharma" },
          { phone: { in: ["9876543210", "5875879675", "4343343443", "9865797789", "9812099999"] } },
          { patientCode: "PAT-2026-D61D7E" }, // duplicate patient from admin04
        ],
      },
    });

    const fakePatientIds = fakePatients.map((p) => p.id);
    console.log(`Found ${fakePatients.length} fake/test patient records to remove.`);

    if (fakePatientIds.length > 0) {
      // Delete associated appointments
      const delApptTests = await prisma.appointmentTest.deleteMany({
        where: { appointment: { patientId: { in: fakePatientIds } } },
      });
      const delAppts = await prisma.appointment.deleteMany({
        where: { patientId: { in: fakePatientIds } },
      });
      console.log(`✓ Deleted ${delAppts.count} appointments associated with fake patients.`);

      // Delete associated reports
      const delRepTests = await prisma.reportTest.deleteMany({
        where: { report: { patientId: { in: fakePatientIds } } },
      });
      const delAi = await prisma.aIExplanation.deleteMany({
        where: { report: { patientId: { in: fakePatientIds } } },
      });
      const delReports = await prisma.report.deleteMany({
        where: { patientId: { in: fakePatientIds } },
      });
      console.log(`✓ Deleted ${delReports.count} reports associated with fake patients.`);

      // Delete the fake patients
      const delPatients = await prisma.patient.deleteMany({
        where: { id: { in: fakePatientIds } },
      });
      console.log(`✓ Deleted ${delPatients.count} fake patient profiles.`);
    }

    // 2. Delete fake / test user accounts
    const fakeUsers = await prisma.user.findMany({
      where: {
        OR: [
          { email: "patient@labcare.local" },
          { email: "admin04@gmail.com" },
        ],
      },
    });

    if (fakeUsers.length > 0) {
      const fakeUserIds = fakeUsers.map((u) => u.id);
      await prisma.notification.deleteMany({
        where: { userId: { in: fakeUserIds } },
      });
      const delUsers = await prisma.user.deleteMany({
        where: { id: { in: fakeUserIds } },
      });
      console.log(`✓ Deleted ${delUsers.count} fake user accounts (${fakeUsers.map((u) => u.email).join(", ")}).`);
    }

    // 3. Clear orphaned notifications
    const delNotifs = await prisma.notification.deleteMany({
      where: {
        message: { contains: "Test Verification" },
      },
    });
    if (delNotifs.count > 0) {
      console.log(`✓ Deleted ${delNotifs.count} test notifications.`);
    }

    // 4. Update seed.js and dbBootstrap.js so Arun Kumar is NOT re-created on startup!
    console.log("\n=======================================================");
    console.log("✓ Fake user data successfully purged!");
    console.log("=======================================================\n");

    // Display remaining clean users and patients
    const remainingUsers = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true },
    });
    console.log("Remaining Active Users:");
    console.table(remainingUsers);

    const remainingPatients = await prisma.patient.findMany({
      select: { id: true, patientCode: true, fullName: true, phone: true, email: true },
    });
    console.log("Remaining Active Patients:");
    console.table(remainingPatients);
  } catch (err) {
    console.error("❌ Cleanup error:", err.message);
  } finally {
    await prisma.$disconnect();
  }
}

cleanFakeData();
