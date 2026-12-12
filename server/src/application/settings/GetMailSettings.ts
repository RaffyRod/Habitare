import { eq } from "drizzle-orm";
import type { Db } from "../../infrastructure/db/client.js";
import { appSettings } from "../../infrastructure/db/schema.js";

export type MailSettingsView = {
  adminEmail: string | null;
  emailRemindersEnabled: boolean;
  gmailConfigured: boolean;
};

/**
 * Public mail settings (app password never returned).
 */
export class GetMailSettings {
  constructor(private readonly db: Db["db"]) {}

  async execute(): Promise<MailSettingsView> {
    const rows = await this.db
      .select({
        adminEmail: appSettings.adminEmail,
        emailRemindersEnabled: appSettings.emailRemindersEnabled,
        gmailAppPassword: appSettings.gmailAppPassword,
      })
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .limit(1);
    const row = rows[0];
    return {
      adminEmail: row?.adminEmail ?? null,
      emailRemindersEnabled: row?.emailRemindersEnabled ?? true,
      gmailConfigured: Boolean(row?.gmailAppPassword?.trim()),
    };
  }
}
