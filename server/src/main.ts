import { loadEnv } from "./infrastructure/config/env.js";
import { buildApp } from "./composition/buildApp.js";

const EMAIL_JOB_INTERVAL_MS = 60 * 60 * 1000;

async function main() {
  const env = loadEnv();
  const { app, runPaymentEmailJobs } = await buildApp(env);

  await app.listen({
    host: env.API_HOST,
    port: env.API_PORT,
  });

  app.log.info(
    `Habitare API listening on http://${env.API_HOST}:${env.API_PORT}`,
  );

  const tick = async () => {
    const result = await runPaymentEmailJobs.execute();
    if (result.sent > 0 || result.failed > 0) {
      app.log.info(
        {
          considered: result.considered,
          sent: result.sent,
          skipped: result.skipped,
          failed: result.failed,
        },
        "payment email job",
      );
    }
  };

  // Fire once shortly after boot, then hourly.
  setTimeout(() => {
    void tick();
  }, 15_000);
  setInterval(() => {
    void tick();
  }, EMAIL_JOB_INTERVAL_MS);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
