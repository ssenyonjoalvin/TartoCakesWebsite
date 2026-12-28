import type { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";
import { isLocalDatabase, parseDatabaseUrl } from "../src/lib/db-url";

const EXAMPLE_PASSWORD = "TartoAdmin2026";

/** The example password is public in this repository, so it only works locally. */
export function firstAdminPassword(
  password = process.env.ADMIN_PASSWORD,
  local = isLocalDatabase(parseDatabaseUrl().host)
) {
  if (local) return password || EXAMPLE_PASSWORD;
  if (!password || password === EXAMPLE_PASSWORD || password.length < 12) {
    throw new Error(
      "Set ADMIN_PASSWORD to a private password of at least 12 characters before creating the first administrator on a hosted database."
    );
  }
  return password;
}

export async function createFirstAdmin(prisma: PrismaClient) {
  if ((await prisma.adminUser.count()) > 0) {
    console.log("Admin account already exists.");
    return;
  }

  const password = firstAdminPassword();
  const email = (process.env.ADMIN_EMAIL ?? "admin@tartocakes.com")
    .trim()
    .toLowerCase();

  await prisma.adminUser.create({
    data: {
      email,
      name: "Tarto Admin",
      passwordHash: hashPassword(password),
      role: "ADMIN",
      active: true,
    },
  });

  console.log(`Created admin: ${email}`);
  console.log("Password is the ADMIN_PASSWORD value in .env");
}
