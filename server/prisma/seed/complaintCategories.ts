import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.js";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not defined. Add it to your .env file.");
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  // Find or create Water Department (matches "Water" or "Water Distribution")
  let waterDept = await prisma.department.findFirst({
    where: {
      name: { contains: "water", mode: "insensitive" },
      isActive: true,
    },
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
      description: "Major rupture, burst, or structural damage to water supply pipelines.",
    },
    {
      name: "Pump Breakdown",
      description: "Failure or malfunction of municipal water pumping stations or booster pumps.",
    },
    {
      name: "Pipeline Leakage",
      description: "Water leakage from distribution mains, valves, joints, or service lines.",
    },
    {
      name: "Dirty / Sewage Water",
      description: "Contaminated, muddy, foul-smelling, or sewage-mixed water supply.",
    },
    {
      name: "Water Pressure Problem (Low Pressure)",
      description: "Insufficient water pressure or irregular flow during scheduled supply hours.",
    },
    {
      name: "Water Quality",
      description: "Concerns regarding water turbidity, odor, taste, or chemical/chlorine levels.",
    },
  ];

  for (const cat of categories) {
    const existing = await prisma.complaintCategory.findFirst({
      where: {
        name: cat.name,
        departmentId: waterDept.id,
      },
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
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
