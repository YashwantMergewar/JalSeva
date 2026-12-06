-- AlterEnum
ALTER TYPE "EntityType" ADD VALUE 'WATER_SCHEDULE_RULE';

-- AlterTable
ALTER TABLE "water_schedules" ADD COLUMN     "isOverride" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "overrideReason" TEXT,
ADD COLUMN     "ruleId" TEXT;

-- CreateTable
CREATE TABLE "water_schedule_rules" (
    "id" TEXT NOT NULL,
    "wardId" TEXT NOT NULL,
    "effectiveStartDate" DATE NOT NULL,
    "effectiveEndDate" DATE,
    "daysOfWeek" INTEGER[] DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::INTEGER[],
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "assignedPlumberId" TEXT,
    "remarks" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "water_schedule_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "water_schedule_rules_wardId_idx" ON "water_schedule_rules"("wardId");

-- CreateIndex
CREATE INDEX "water_schedule_rules_assignedPlumberId_idx" ON "water_schedule_rules"("assignedPlumberId");

-- CreateIndex
CREATE INDEX "water_schedule_rules_createdBy_idx" ON "water_schedule_rules"("createdBy");

-- CreateIndex
CREATE INDEX "water_schedules_ruleId_idx" ON "water_schedules"("ruleId");

-- CreateIndex
CREATE INDEX "water_schedules_scheduledDate_idx" ON "water_schedules"("scheduledDate");

-- AddForeignKey
ALTER TABLE "water_schedule_rules" ADD CONSTRAINT "water_schedule_rules_wardId_fkey" FOREIGN KEY ("wardId") REFERENCES "wards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "water_schedule_rules" ADD CONSTRAINT "water_schedule_rules_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "water_schedule_rules" ADD CONSTRAINT "water_schedule_rules_assignedPlumberId_fkey" FOREIGN KEY ("assignedPlumberId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "water_schedules" ADD CONSTRAINT "water_schedules_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "water_schedule_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;
