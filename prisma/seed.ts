import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { parseDatabaseUrl } from "../src/lib/db-url";
import { createFirstAdmin, firstAdminPassword } from "./first-admin";
import { seedCatalog } from "./seed-catalog";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set.");
}

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb({
    ...parseDatabaseUrl(),
    connectionLimit: 2,
    allowPublicKeyRetrieval: true,
    // The driver gives up after 1s by default, too short for a distant database.
    connectTimeout: 10_000,
  }),
});

async function main() {
  // Once an administrator exists the site is in use. Seeding again would bring
  // back cakes that were deleted on purpose.
  if ((await prisma.adminUser.count()) > 0) {
    console.log("This database is already set up, so nothing was added.");
    return;
  }

  firstAdminPassword(); // Refuse a weak password before saving anything.
  await seedCatalog(prisma);
  await createFirstAdmin(prisma); // Last, so a failed run can be repeated.
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await Promise.race([
      prisma.$disconnect(),
      new Promise((resolve) => setTimeout(resolve, 500)),
    ]);
  });
