import { eq } from "drizzle-orm";
import type { Db } from "../../infrastructure/db/client.js";
import { appSettings } from "../../infrastructure/db/schema.js";

/**
 * Read configured late-fee percent (default 5).
 */
export class GetMoraPercent {
  constructor(private readonly db: Db["db"]) {}

  async execute(): Promise<number> {
    const rows = await this.db
      .select({ moraPercent: appSettings.moraPercent })
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .limit(1);
    const raw = rows[0]?.moraPercent;
    const n = raw == null ? 5 : Number(raw);
    return Number.isFinite(n) ? n : 5;
  }
}
