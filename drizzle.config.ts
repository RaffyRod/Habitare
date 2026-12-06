import { defineConfig } from "drizzle-kit";
import "dotenv/config";

export default defineConfig({
  schema: "./server/src/infrastructure/db/schema.ts",
  out: "./server/drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://habitare:habitare_dev_only@127.0.0.1:5432/habitare",
  },
  strict: true,
  verbose: true,
});
