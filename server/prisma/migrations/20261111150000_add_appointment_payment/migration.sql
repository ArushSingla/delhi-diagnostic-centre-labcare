ALTER TABLE "Appointment"
  ADD COLUMN "paymentMethod" TEXT NOT NULL DEFAULT 'COD',
  ADD COLUMN "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING_COLLECTION',
  ADD COLUMN "paymentAmountPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "paymentGatewayOrderId" TEXT,
  ADD COLUMN "paymentGatewayPaymentId" TEXT,
  ADD COLUMN "paymentUpdatedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Appointment_paymentGatewayPaymentId_key"
  ON "Appointment"("paymentGatewayPaymentId");