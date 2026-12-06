import { defineConfig } from "drizzle-kit";

process.loadEnvFile(new URL("../../.env", import.meta.url).pathname);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  casing: "snake_case",
});
