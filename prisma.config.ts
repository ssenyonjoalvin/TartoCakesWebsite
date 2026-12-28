import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Building the site needs no database, so a missing address is allowed here.
    // Commands that do need it, such as `migrate deploy`, still stop without it.
    url: process.env.DATABASE_URL ?? "",
  },
});
