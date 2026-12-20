/**
 * Automated Full-Stack Backend Health & Integration Verification Suite
 * Exercises all core workflows: Auth, Public API, Appointments, Specimen Barcodes,
 * Clinical Reports, PDF Generation, Invoices, AI Assistance, and Admin Dashboards.
 */

const BASE_URL = process.env.API_URL || "http://localhost:4000/api";

const results = [];

function logPass(title, details = "") {
  console.log(`  \x1b[32m✓ PASS\x1b[0m: ${title} ${details ? `\x1b[90m(${details})\x1b[0m` : ""}`);
  results.push({ title, status: "PASS", details });
}

function logFail(title, error) {
  console.error(`  \x1b[31m✗ FAIL\x1b[0m: ${title}`);
  console.error(`         \x1b[31m${error}\x1b[0m`);
  results.push({ title, status: "FAIL", error: String(error) });
}

async function run() {
  console.log("\n=======================================================");
  console.log("   LabCare Enterprise Backend Verification Suite");
  console.log(`   Target Endpoint: ${BASE_URL}`);
  console.log("=======================================================\n");

  let adminToken = null;
  let techToken = null;
  let patientToken = null;
  let testPatientId = null;
  let testAppointmentId = null;
  let testReportId = null;
  let testQrToken = null;

  // 1. Health Checks
  try {
    const res = await fetch(`${BASE_URL}/health`);
    const data = await res.json();
    if (res.ok && data.status === "ok") {
      logPass("Liveness Health Check (/api/health)", `Uptime: ${Math.round(data.uptime)}s`);
    } else {
      throw new Error(`Unexpected status: ${data.status}`);
    }
  } catch (err) {
    logFail("Liveness Health Check (/api/health)", err.message);
  }

  // 2. Verify /api/health/deep requires admin authentication
  try {
    const res = await fetch(`${BASE_URL}/health/deep`);
    if (res.status === 401) {
      logPass("Deep Diagnostics Auth Guard (/api/health/deep)", "Unauthenticated request blocked with 401");
    } else {
      throw new Error(`Expected 401 without auth, got ${res.status}`);
    }
  } catch (err) {
    logFail("Deep Diagnostics Auth Guard (/api/health/deep)", err.message);
  }

  // 3. Public Tests Catalogue
  let availableTestIds = [];
  try {
    const res = await fetch(`${BASE_URL}/public/tests`);
    const tests = await res.json();
    if (res.ok && Array.isArray(tests) && tests.length > 0) {
      availableTestIds = tests.slice(0, 3).map((t) => t.id);
      logPass("Public Tests Catalogue (/api/public/tests)", `${tests.length} tests active`);
    } else {
      throw new Error("No tests returned or invalid structure");
    }
  } catch (err) {
    logFail("Public Tests Catalogue (/api/public/tests)", err.message);
  }

  // 4. Public Packages Catalogue
  try {
    const res = await fetch(`${BASE_URL}/public/packages`);
    const packages = await res.json();
    if (res.ok && Array.isArray(packages) && packages.length > 0) {
      logPass("Public Packages Catalogue (/api/public/packages)", `${packages.length} curated packages active`);
    } else {
      throw new Error("No packages returned");
    }
  } catch (err) {
    logFail("Public Packages Catalogue (/api/public/packages)", err.message);
  }

  // 5. Authentication: Admin Login
  try {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@labcare.local", password: "ChangeMe123!" }),
    });
    const data = await res.json();
    if (res.ok && data.token && data.user?.role === "ADMIN") {
      adminToken = data.token;
      logPass("Admin Authentication (/api/auth/login)", `Logged in as: ${data.user.name}`);
    } else {
      throw new Error(data.error || "Login failed");
    }
  } catch (err) {
    logFail("Admin Authentication (/api/auth/login)", err.message);
  }

  // 6. Authentication: Technician Login
  try {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "technician@labcare.local", password: "ChangeMe123!" }),
    });
    const data = await res.json();
    if (res.ok && data.token && data.user?.role === "LAB_TECHNICIAN") {
      techToken = data.token;
      logPass("Technician Authentication (/api/auth/login)", `Logged in as: ${data.user.name}`);
    } else {
      throw new Error(data.error || "Login failed");
    }
  } catch (err) {
    logFail("Technician Authentication (/api/auth/login)", err.message);
  }

  // 7. Profile Endpoint (/api/auth/me)
  try {
    const res = await fetch(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = await res.json();
    if (res.ok && data.email === "admin@labcare.local") {
      logPass("User Profile & Role Verification (/api/auth/me)", `Role: ${data.role}`);
    } else {
      throw new Error(data.error || "Profile check failed");
    }
  } catch (err) {
    logFail("User Profile & Role Verification (/api/auth/me)", err.message);
  }

  // 8. Admin Dashboard Analytics (/api/dashboard)
  try {
    const res = await fetch(`${BASE_URL}/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = await res.json();
    if (res.ok && data.patients !== undefined) {
      logPass("Dashboard Analytics Aggregation (/api/dashboard)", `Tests: ${data.tests}, Pending Reports: ${data.reportsPending}, Patients: ${data.patients}`);
    } else {
      throw new Error(data.error || "Failed to load dashboard metrics");
    }
  } catch (err) {
    logFail("Dashboard Analytics Aggregation (/api/dashboard)", err.message);
  }

  // 9. Public Online Booking (/api/public/appointments)
  try {
    const testPhone = `98120${Math.floor(10000 + Math.random() * 90000)}`;
    const res = await fetch(`${BASE_URL}/public/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Test Verification Patient",
        phone: testPhone,
        email: "verify.patient@labcare.local",
        gender: "Female",
        address: "Sector 14, Jind",
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        testIds: availableTestIds,
        collectionType: "HOME",
        notes: "Automated test suite sample collection",
        paymentMethod: "COD",
      }),
    });
    const data = await res.json();
    if (res.ok && data.success && data.appointmentId) {
      testAppointmentId = data.appointmentId;
      logPass("Public Diagnostic Booking (/api/public/appointments)", `Booking Ref: #${data.bookingReference}, Total: ₹${data.totalAmount}`);
    } else {
      throw new Error(data.error || "Booking failed");
    }
  } catch (err) {
    logFail("Public Diagnostic Booking (/api/public/appointments)", err.message);
  }

  // 10. Specimen Barcode & Laboratory Tracking
  if (testAppointmentId && techToken) {
    try {
      const res = await fetch(`${BASE_URL}/appointments/${testAppointmentId}/specimen-status`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${techToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ specimenStatus: "SAMPLE_COLLECTED" }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.barcode) {
        logPass("Specimen Tracking & Barcode Generation (/api/appointments/:id/specimen-status)", `Barcode: ${data.barcode}`);
      } else {
        throw new Error(data.error || "Specimen status update failed");
      }
    } catch (err) {
      logFail("Specimen Tracking & Barcode Generation", err.message);
    }
  }

  // 11. Universal Tax Invoice & PDF Generation (Authenticated + Unauth blocked)
  if (testAppointmentId && adminToken) {
    try {
      // Unauth check
      const resUnauth = await fetch(`${BASE_URL}/appointments/${testAppointmentId}/invoice`);
      if (resUnauth.status !== 401) {
        throw new Error(`Expected 401 for unauthenticated invoice, got ${resUnauth.status}`);
      }

      // JSON format (authorized)
      const resJson = await fetch(`${BASE_URL}/appointments/${testAppointmentId}/invoice?format=json`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const dataJson = await resJson.json();

      // PDF format (authorized)
      const resPdf = await fetch(`${BASE_URL}/appointments/${testAppointmentId}/invoice?format=pdf`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const pdfBlob = await resPdf.arrayBuffer();

      if (resJson.ok && dataJson.invoiceNumber && resPdf.ok && pdfBlob.byteLength > 1000) {
        logPass("GST Tax Invoice Engine (Auth HTML/JSON & PDF)", `Invoice: ${dataJson.invoiceNumber}, PDF Size: ${Math.round(pdfBlob.byteLength / 1024)}KB`);
      } else {
        throw new Error("Invoice data or PDF generation returned incomplete output");
      }
    } catch (err) {
      logFail("GST Tax Invoice Engine", err.message);
    }
  }

  // 12. Convert Appointment to Clinical Report
  if (testAppointmentId && techToken) {
    try {
      const res = await fetch(`${BASE_URL}/appointments/${testAppointmentId}/create-report`, {
        method: "POST",
        headers: { Authorization: `Bearer ${techToken}` },
      });
      const data = await res.json();
      if (res.ok && data.id && data.reportNumber) {
        testReportId = data.id;
        testQrToken = data.shareToken || data.qrTokenHash;
        logPass("Appointment to Clinical Report Conversion (/create-report)", `Report #${data.reportNumber}`);
      } else {
        throw new Error(data.error || "Failed to create report");
      }
    } catch (err) {
      logFail("Appointment to Clinical Report Conversion", err.message);
    }
  }

  // 13. Clinical Result Entry & Publication
  if (testReportId && techToken && adminToken) {
    try {
      // Fetch report to get test item IDs
      const rRes = await fetch(`${BASE_URL}/reports`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const reports = await rRes.json();
      const currentReport = reports.find((r) => r.id === testReportId);

      const resultItems = (currentReport?.tests || []).map((t) => ({
        id: t.id,
        resultValue: "13.8",
        unit: "g/dL",
        referenceRange: "12.0 - 16.0",
        flag: "NORMAL",
        technicianNote: "Sample processed on fully automated hematology analyzer.",
      }));

      // Enter results
      const resUpdate = await fetch(`${BASE_URL}/reports/${testReportId}/results`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${techToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ results: resultItems }),
      });
      if (!resUpdate.ok) throw new Error("Failed to record results");

      // Verify report (Admin)
      const resVerify = await fetch(`${BASE_URL}/reports/${testReportId}/verify`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!resVerify.ok) throw new Error("Failed to verify report");

      // Publish report (Admin)
      const resPub = await fetch(`${BASE_URL}/reports/${testReportId}/publish`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const pubData = await resPub.json();
      if (resPub.ok && pubData.status === "PUBLISHED") {
        logPass("Clinical Pathology Workflow (Entry -> Verification -> Publication)", `Report #${pubData.reportNumber} PUBLISHED`);
      } else {
        throw new Error(pubData.error || "Failed to publish report");
      }
    } catch (err) {
      logFail("Clinical Pathology Workflow", err.message);
    }
  }

  // 14. Public QR Verification & AI Clinical Explanation
  if (testQrToken) {
    try {
      // Public session
      const resSess = await fetch(`${BASE_URL}/public/reports/${testQrToken}/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: "123456" }),
      });
      const sessData = await resSess.json();

      // Public AI Explanation
      const resAi = await fetch(`${BASE_URL}/public/reports/${testQrToken}/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const aiData = await resAi.json();

      if (resSess.ok && sessData.success && resAi.ok && aiData.explanation) {
        logPass("Public QR Verification & AI Clinical Explanation Engine", `Session: OK, Explanation generated (${aiData.explanation.length} chars)`);
      } else {
        throw new Error("Public report verification or AI explanation failed");
      }
    } catch (err) {
      logFail("Public QR Verification & AI Clinical Explanation Engine", err.message);
    }
  }

  // 15. NABL Certified PDF Report Generation
  if (testReportId && adminToken) {
    try {
      const res = await fetch(`${BASE_URL}/reports/${testReportId}/pdf`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const pdfBuffer = await res.arrayBuffer();
      if (res.ok && pdfBuffer.byteLength > 2000) {
        logPass("NABL Certified PDF Report Generator (/api/reports/:id/pdf)", `PDF Generated Successfully: ${Math.round(pdfBuffer.byteLength / 1024)}KB`);
      } else {
        throw new Error(`Failed to generate PDF, size: ${pdfBuffer.byteLength}`);
      }
    } catch (err) {
      logFail("NABL Certified PDF Report Generator", err.message);
    }
  }

  // Transient Test Data Auto-Cleanup
  try {
    const { default: prisma } = await import("../src/config/db.js");
    if (testReportId) {
      await prisma.reportTest.deleteMany({ where: { reportId: testReportId } });
      await prisma.aIExplanation.deleteMany({ where: { reportId: testReportId } });
      await prisma.report.deleteMany({ where: { id: testReportId } });
    }
    if (testAppointmentId) {
      await prisma.appointmentTest.deleteMany({ where: { appointmentId: testAppointmentId } });
      const appt = await prisma.appointment.findUnique({ where: { id: testAppointmentId } });
      if (appt) {
        await prisma.appointment.delete({ where: { id: testAppointmentId } });
        await prisma.patient.deleteMany({ where: { id: appt.patientId } });
      }
    }
    await prisma.notification.deleteMany({ where: { message: { contains: "Test Verification Patient" } } });
    await prisma.$disconnect();
  } catch {
    // Non-blocking cleanup
  }

  // Print Summary
  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;

  console.log("\n=======================================================");
  console.log(`   Verification Summary: ${passed} Passed, ${failed} Failed out of ${results.length} tests`);
  if (failed === 0) {
    console.log("   \x1b[32m✓ ALL SYSTEMS FULLY OPERATIONAL & READY FOR PRODUCTION\x1b[0m");
  } else {
    console.log("   \x1b[31m⚠️ SOME TESTS ENCOUNTERED ISSUES\x1b[0m");
  }
  console.log("=======================================================\n");

  if (failed > 0) process.exit(1);
}

run().catch((e) => {
  console.error("Fatal suite error:", e);
  process.exit(1);
});
