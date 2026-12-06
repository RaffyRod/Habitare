import { loadEnv } from "../infrastructure/config/env.js";
import { buildApp } from "../composition/buildApp.js";

async function main() {
  const env = loadEnv();
  const { app, close } = await buildApp(env);
  await app.listen({ host: env.API_HOST, port: env.API_PORT });

  const res = await fetch(`http://${env.API_HOST}:${env.API_PORT}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "admin123" }),
  });
  const body = await res.json();
  console.log(JSON.stringify({ status: res.status, body }, null, 2));
  await close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
