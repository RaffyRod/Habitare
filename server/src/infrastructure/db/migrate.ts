import { loadEnv } from "../config/env.js";
import { migratePostgres } from "./migratePostgres.js";

async function main() {
  const env = loadEnv();
  await migratePostgres(env.DATABASE_URL, "./server/drizzle");
  console.log("Migrations applied.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
