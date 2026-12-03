/*
  Warnings:

  - A unique constraint covering the columns `[referenceNumber]` on the table `complaints` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `locationArea` to the `complaints` table without a default value. This is not possible if the table is not empty.
  - Added the required column `locationPincode` to the `complaints` table without a default value. This is not possible if the table is not empty.
  - Added the required column `referenceNumber` to the `complaints` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ComplaintAssignmentType" AS ENUM ('INSPECTION', 'REPAIR');

-- CreateEnum
CREATE TYPE "ComplaintAssignmentStatus" AS ENUM ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ComplaintEventType" AS ENUM ('CREATED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'INSPECTION_SUBMITTED', 'ENGINEER_INSTRUCTIONS', 'REPAIR_STARTED', 'REPAIR_COMPLETED', 'RESOLVED', 'REJECTED', 'REOPENED', 'CLOSED', 'NOTE_ADDED');

-- CreateEnum
CREATE TYPE "ComplaintReportType" AS ENUM ('INSPECTION', 'ENGINEER_INSTRUCTIONS', 'REPAIR_COMPLETION');

-- DropForeignKey
ALTER TABLE "complaints" DROP CONSTRAINT "complaints_addressId_fkey";

-- AlterTable
ALTER TABLE "complaint_assignments" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "assignmentType" "ComplaintAssignmentType" NOT NULL DEFAULT 'INSPECTION',
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "startedAt" TIMESTAMP(3),
ADD COLUMN     "status" "ComplaintAssignmentStatus" NOT NULL DEFAULT 'ASSIGNED';

-- AlterTable
ALTER TABLE "complaint_attachments" ADD COLUMN     "bytes" INTEGER,
ADD COLUMN     "format" TEXT,
ADD COLUMN     "originalFilename" TEXT,
ADD COLUMN     "publicId" TEXT,
ADD COLUMN     "resourceType" TEXT;

-- AlterTable
ALTER TABLE "complaints" ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "locationArea" TEXT NOT NULL,
ADD COLUMN     "locationLandmark" TEXT,
ADD COLUMN     "locationLatitude" DOUBLE PRECISION,
ADD COLUMN     "locationLongitude" DOUBLE PRECISION,
ADD COLUMN     "locationPincode" TEXT NOT NULL,
ADD COLUMN     "referenceNumber" TEXT NOT NULL,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "resolutionDescription" TEXT,
ADD COLUMN     "wardId" TEXT,
ALTER COLUMN "status" SET DEFAULT 'PENDING',
ALTER COLUMN "priority" SET DEFAULT 'MEDIUM',
ALTER COLUMN "addressId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "complaint_events" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "eventType" "ComplaintEventType" NOT NULL,
    "description" TEXT NOT NULL,
    "metadata" JSONB,
    "performedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_reports" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "reportType" "ComplaintReportType" NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_reference_counters" (
    "year" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "complaint_reference_counters_pkey" PRIMARY KEY ("year")
);

-- CreateIndex
CREATE INDEX "complaint_events_complaintId_idx" ON "complaint_events"("complaintId");

-- CreateIndex
CREATE INDEX "complaint_events_performedBy_idx" ON "complaint_events"("performedBy");

-- CreateIndex
CREATE INDEX "complaint_events_createdAt_idx" ON "complaint_events"("createdAt");

-- CreateIndex
CREATE INDEX "complaint_reports_complaintId_idx" ON "complaint_reports"("complaintId");

-- CreateIndex
CREATE INDEX "complaint_reports_createdBy_idx" ON "complaint_reports"("createdBy");

-- CreateIndex
CREATE INDEX "complaint_assignments_status_idx" ON "complaint_assignments"("status");

-- CreateIndex
CREATE UNIQUE INDEX "complaints_referenceNumber_key" ON "complaints"("referenceNumber");

-- CreateIndex
CREATE INDEX "complaints_wardId_idx" ON "complaints"("wardId");

-- CreateIndex
CREATE INDEX "complaints_status_idx" ON "complaints"("status");

-- CreateIndex
CREATE INDEX "complaints_referenceNumber_idx" ON "complaints"("referenceNumber");

-- CreateIndex
CREATE INDEX "complaints_createdAt_idx" ON "complaints"("createdAt");

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_wardId_fkey" FOREIGN KEY ("wardId") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_events" ADD CONSTRAINT "complaint_events_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_events" ADD CONSTRAINT "complaint_events_performedBy_fkey" FOREIGN KEY ("performedBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_reports" ADD CONSTRAINT "complaint_reports_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_reports" ADD CONSTRAINT "complaint_reports_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
