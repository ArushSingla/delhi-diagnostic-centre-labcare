LABCARE ROLE-BASED ACCESS CONTROL PATCH

FILES TO REPLACE
1. server/prisma/schema.prisma  <- schema.prisma
2. server/src/index.js          <- index.js
3. client/src/App.jsx           <- App.jsx

WHAT THIS PATCH ADDS
- PATIENT login and registration, linked to the Patient record.
- Admin-only patient directory and test catalogue management.
- Admin can see/manage all appointments and assign each appointment to a LAB_TECHNICIAN.
- Technician can see/update only appointments assigned to their own user ID.
- Admin creates reports and assigns each report to a technician.
- Technician can see/download only assigned reports, enter results, and submit them.
- Admin verifies submitted reports, publishes verified reports, and generates QR codes.
- Patient sees only their own appointments and published reports.
- Existing QR token + six-digit PIN verification flow is retained.
- Backend enforces permissions; hiding frontend navigation is not the security boundary.

REPORT WORKFLOW
DRAFT -> PROCESSING (results saved) -> SUBMITTED (technician submits) -> VERIFIED (admin verifies) -> PUBLISHED (admin publishes; QR generated).

MIGRATION / RUN
1. Back up your PostgreSQL database first.
2. Replace the three files above.
3. From the server directory, run:
   npx prisma migrate dev --name add_labcare_rbac
   npx prisma generate
   npm run dev
4. From the client directory, run your usual frontend command (for example npm run dev).

IMPORTANT
- Do NOT run `prisma migrate reset`.
- Do NOT manually execute migration.sql if Prisma has already applied the same schema changes. migration.sql is provided only as a reference for the additive database changes.
- If you already applied the earlier Phase 1 patient-account migration, Prisma should generate only the missing assignment/status changes.
- Existing LAB_TECHNICIAN and ADMIN accounts remain. Patient registration creates PATIENT accounts.
- New report creation now requires an assigned technician.
- Existing reports with no assignedTechnicianId remain visible to Admin, but not to technicians until an Admin assigns them.
- Existing appointments with no assignedTechnicianId remain visible to Admin, but not to technicians until assigned.

VALIDATION PERFORMED HERE
- Backend JavaScript syntax check passed (`node --check index.js`).
- Frontend JSX transpilation parse check passed.
- This environment does not contain your local PostgreSQL database or full app dependencies, so Prisma migration and end-to-end browser/API testing must be run on your Mac.
