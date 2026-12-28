ALTER TYPE "ComplaintStatus" ADD VALUE IF NOT EXISTS 'RETURNED_TO_CLERK';

-- Preserve existing Clerk accounts and migrate them to the single CLERK role.
INSERT INTO "roles" ("id", "name", "description", "createdAt")
SELECT
  md5(random()::text || clock_timestamp()::text),
  'CLERK',
  'Handles complaint assignment and final administrative decisions.',
  CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "roles" WHERE "name" = 'CLERK');

UPDATE "users"
SET "roleId" = (SELECT "id" FROM "roles" WHERE "name" = 'CLERK' LIMIT 1),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "roleId" IN (
  SELECT "id" FROM "roles" WHERE "name" IN ('JUNIOR_CLERK', 'SENIOR_CLERK')
);

DELETE FROM "roles"
WHERE "name" IN ('JUNIOR_CLERK', 'SENIOR_CLERK')
  AND NOT EXISTS (
    SELECT 1 FROM "users" WHERE "users"."roleId" = "roles"."id"
  );
