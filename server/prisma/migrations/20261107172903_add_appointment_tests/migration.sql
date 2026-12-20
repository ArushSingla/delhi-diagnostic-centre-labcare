-- CreateTable
CREATE TABLE "AppointmentTest" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,

    CONSTRAINT "AppointmentTest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AppointmentTest_testId_idx"
ON "AppointmentTest"("testId");

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentTest_appointmentId_testId_key"
ON "AppointmentTest"("appointmentId", "testId");

-- AddForeignKey
ALTER TABLE "AppointmentTest"
ADD CONSTRAINT "AppointmentTest_appointmentId_fkey"
FOREIGN KEY ("appointmentId")
REFERENCES "Appointment"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppointmentTest"
ADD CONSTRAINT "AppointmentTest_testId_fkey"
FOREIGN KEY ("testId")
REFERENCES "Test"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
