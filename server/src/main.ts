import { loadEnv } from "./infrastructure/config/env.js";
import { buildApp } from "./composition/buildApp.js";

async function main() {
  const env = loadEnv();
  const { app } = await buildApp(env);

  await app.listen({
    host: env.API_HOST,
    port: env.API_PORT,
  });

  app.log.info(
    `Habitare API listening on http://${env.API_HOST}:${env.API_PORT}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
