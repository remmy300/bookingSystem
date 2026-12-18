-- AlterTable
ALTER TABLE "User" ADD COLUMN     "cancellationHours" INTEGER NOT NULL DEFAULT 24;

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "reminderSentAt" TIMESTAMP(3);
