/**
 * prisma/seed.ts – Unified seed entry point for Prisma 7
 *
 * Prisma 7 reads the seed command from prisma7.config.ts (migrations.seed),
 * NOT from package.json. This file is that single entry point.
 *
 * Run:  npx prisma db seed
 */

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { Pool } from "pg";
import bcrypt from "bcrypt";

// ── Shared connection ────────────────────────────────────────────────────────

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not defined. Add it to your .env file.");
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// ── 1. Roles ─────────────────────────────────────────────────────────────────

async function seedRoles() {
  console.log("🌱  Seeding roles…");
  await prisma.role.createMany({
    data: [
      {
        name: "ENGINEER",
        description:
          "Manages water supply operations, schedules, complaints, and field activities.",
      },
      {
        name: "SENIOR_CLERK",
        description:
          "Handles administrative processing, complaints, service applications, and reports.",
      },
      {
        name: "JUNIOR_CLERK",
        description:
          "Handles complaint registration, service applications, and administrative support.",
      },
      {
        name: "PLUMBER",
        description:
          "Handles water dispatch, field visits, repairs, and complaint resolution.",
      },
      {
        name: "ADMIN",
        description:
          "Handles all administrative tasks including employee registration, department management, user management, role management, complaint management, and schedule management.",
      },
    ],
    skipDuplicates: true,
  });
  console.log("   ✅ Roles done.");
}

// ── 2. Admin user ────────────────────────────────────────────────────────────

async function seedAdmin() {
  console.log("🌱  Seeding admin user…");

  const email = process.env.INITIAL_ADMIN_EMAIL;
  const password_hash = process.env.INITIAL_ADMIN_PASSWORD;
  const fullname = process.env.INITIAL_ADMIN_NAME;

  if (!email || !password_hash || !fullname) {
    console.warn(
      "   ⚠️  INITIAL_ADMIN_EMAIL / INITIAL_ADMIN_PASSWORD / INITIAL_ADMIN_NAME not set – skipping admin seed."
    );
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("   ℹ️  Initial admin already exists – skipped.");
    return;
  }

  const adminRole = await prisma.role.findFirst({ where: { name: "ADMIN" } });
  if (!adminRole) {
    throw new Error("ADMIN role missing – run role seed first.");
  }

  const hashedPassword = await bcrypt.hash(password_hash, 12);

  await prisma.user.create({
    data: {
      fullname,
      mobile_no: process.env.INITIAL_ADMIN_MOBILE ?? "9999999999",
      email,
      password_hash: hashedPassword,
      userType: "EMPLOYEE",
      roleId: adminRole.id,
    },
  });

  console.log("   ✅ Admin user created.");
}

// ── 3. Wards ─────────────────────────────────────────────────────────────────

async function seedWards() {
  console.log("🌱  Seeding wards…");

  const wardsData = [
    { wardNumber: 1,  name: "Ward 1",  description: "Ward 1 – North Sector"       },
    { wardNumber: 2,  name: "Ward 2",  description: "Ward 2 – Civil Lines"         },
    { wardNumber: 3,  name: "Ward 3",  description: "Ward 3 – Railway Colony"      },
    { wardNumber: 4,  name: "Ward 4",  description: "Ward 4 – Market Area"         },
    { wardNumber: 5,  name: "Ward 5",  description: "Ward 5 – Central Zone"        },
    { wardNumber: 6,  name: "Ward 6",  description: "Ward 6 – East Extension"      },
    { wardNumber: 7,  name: "Ward 7",  description: "Ward 7 – Shastri Nagar"       },
    { wardNumber: 8,  name: "Ward 8",  description: "Ward 8 – Old Mandi"           },
    { wardNumber: 9,  name: "Ward 9",  description: "Ward 9 – Industrial Belt"     },
    { wardNumber: 10, name: "Ward 10", description: "Ward 10 – South Point"        },
    { wardNumber: 11, name: "Ward 11", description: "Ward 11 – Subhash Park"       },
    { wardNumber: 12, name: "Ward 12", description: "Ward 12 – Nehru Enclave"      },
    { wardNumber: 13, name: "Ward 13", description: "Ward 13 – University Ridge"   },
    { wardNumber: 14, name: "Ward 14", description: "Ward 14 – West Gate"          },
    { wardNumber: 15, name: "Ward 15", description: "Ward 15 – Greenfield Valley"  },
  ];

  for (const w of wardsData) {
    const existing = await prisma.ward.findFirst({
      where: { wardNumber: w.wardNumber },
    });
    if (!existing) {
      await prisma.ward.create({
        data: { ...w, isActive: true },
      });
    }
  }

  console.log("   ✅ Wards done.");
}

// ── 4. Complaint categories ───────────────────────────────────────────────────

async function seedComplaintCategories() {
  console.log("🌱  Seeding complaint categories…");

  let waterDept = await prisma.department.findFirst({
    where: { name: { equals: "Water", mode: "insensitive" } },
  });

  if (!waterDept) {
    waterDept = await prisma.department.create({
      data: {
        name: "Water",
        description: "Municipal Water Supply and Distribution Department",
        isActive: true,
      },
    });
  }

  const categories = [
    {
      name: "Pipeline Breakdown",
      description:
        "Major rupture, burst, or structural damage to water supply pipelines.",
    },
    {
      name: "Pump Breakdown",
      description:
        "Failure or malfunction of municipal water pumping stations or booster pumps.",
    },
    {
      name: "Pipeline Leakage",
      description:
        "Water leakage from distribution mains, valves, joints, or service lines.",
    },
    {
      name: "Dirty / Sewage Water",
      description:
        "Contaminated, muddy, foul-smelling, or sewage-mixed water supply.",
    },
    {
      name: "Water Pressure Problem (Low Pressure)",
      description:
        "Insufficient water pressure or irregular flow during scheduled supply hours.",
    },
    {
      name: "Water Quality",
      description:
        "Concerns regarding water turbidity, odor, taste, or chemical/chlorine levels.",
    },
  ];

  for (const cat of categories) {
    const existing = await prisma.complaintCategory.findFirst({
      where: { name: cat.name, departmentId: waterDept.id },
    });
    if (!existing) {
      await prisma.complaintCategory.create({
        data: {
          name: cat.name,
          description: cat.description,
          departmentId: waterDept.id,
          isActive: true,
        },
      });
    }
  }

  console.log("   ✅ Complaint categories done.");
}

// ── Runner ────────────────────────────────────────────────────────────────────

async function main() {
  await seedRoles();
  await seedAdmin();
  await seedWards();
  await seedComplaintCategories();
  console.log("\n🎉  Database seeded successfully.");
}

main()
  .catch((e) => {
    console.error("❌  Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
