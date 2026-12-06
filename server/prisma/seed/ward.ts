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
  const wardsData = [
    { wardNumber: 1, name: "Ward 1", description: "Ward 1 - North Sector" },
    { wardNumber: 2, name: "Ward 2", description: "Ward 2 - Civil Lines" },
    { wardNumber: 3, name: "Ward 3", description: "Ward 3 - Railway Colony" },
    { wardNumber: 4, name: "Ward 4", description: "Ward 4 - Market Area" },
    { wardNumber: 5, name: "Ward 5", description: "Ward 5 - Central Zone" },
    { wardNumber: 6, name: "Ward 6", description: "Ward 6 - East Extension" },
    { wardNumber: 7, name: "Ward 7", description: "Ward 7 - Shastri Nagar" },
    { wardNumber: 8, name: "Ward 8", description: "Ward 8 - Old Mandi" },
    { wardNumber: 9, name: "Ward 9", description: "Ward 9 - Industrial Belt" },
    { wardNumber: 10, name: "Ward 10", description: "Ward 10 - South Point" },
    { wardNumber: 11, name: "Ward 11", description: "Ward 11 - Subhash Park" },
    { wardNumber: 12, name: "Ward 12", description: "Ward 12 - Nehru Enclave" },
    { wardNumber: 13, name: "Ward 13", description: "Ward 13 - University Ridge" },
    { wardNumber: 14, name: "Ward 14", description: "Ward 14 - West Gate" },
    { wardNumber: 15, name: "Ward 15", description: "Ward 15 - Greenfield Valley" },
  ];

  for (const w of wardsData) {
    const existing = await prisma.ward.findFirst({
      where: { wardNumber: w.wardNumber }
    });
    if (!existing) {
      await prisma.ward.create({
        data: {
          wardNumber: w.wardNumber,
          name: w.name,
          description: w.description,
          isActive: true,
        }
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
