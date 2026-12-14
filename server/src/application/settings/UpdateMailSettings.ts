import { eq } from "drizzle-orm";
import type { AuditLogRepository } from "../../domain/audit.js";
import {
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import type { Db } from "../../infrastructure/db/client.js";
import { appSettings } from "../../infrastructure/db/schema.js";

export type UpdateMailSettingsCommand = {
  adminEmail?: string | null;
  gmailAppPassword?: string | null;
  emailRemindersEnabled?: boolean;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

/** Same practical shape as client: local@domain with TLD (.com, .net, .do, …). */
const emailRe =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

/**
 * Persist Gmail SMTP settings (admin/superadmin + password).
 */
export class UpdateMailSettings {
  constructor(
    private readonly db: Db["db"],
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: UpdateMailSettingsCommand): Promise<{
    adminEmail: string | null;
    emailRemindersEnabled: boolean;
    gmailConfigured: boolean;
  }> {
    if (input.actorRole !== "admin" && input.actorRole !== "super_admin") {
      throw new ForbiddenError(
        "Solo admin o superadmin puede configurar el correo",
      );
    }
    if (!input.adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
    }

    const actor = await this.users.findByUsername(input.actorUsername);
    if (!actor || actor.id !== input.actorUserId) {
      throw new UnauthorizedError("Sesión inválida");
    }
    const ok = await this.passwords.verify(
      actor.passwordHash,
      input.adminPassword,
    );
    if (!ok) throw new UnauthorizedError("Contraseña incorrecta");

    if (input.adminEmail !== undefined && input.adminEmail !== null) {
      const trimmed = input.adminEmail.trim();
      if (trimmed && !emailRe.test(trimmed)) {
        throw new ValidationError("Gmail inválido");
      }
    }
    if (
      input.gmailAppPassword !== undefined &&
      input.gmailAppPassword !== null &&
      input.gmailAppPassword.trim().length > 0 &&
      input.gmailAppPassword.replace(/\s+/g, "").length < 8
    ) {
      throw new ValidationError("Contraseña de aplicación demasiado corta");
    }

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.adminEmail !== undefined) {
      patch.adminEmail = input.adminEmail?.trim() || null;
    }
    if (input.gmailAppPassword !== undefined) {
      const pass = input.gmailAppPassword?.trim() || "";
      // Empty string clears; omit when UI sends undefined.
      patch.gmailAppPassword = pass || null;
    }
    if (input.emailRemindersEnabled !== undefined) {
      patch.emailRemindersEnabled = input.emailRemindersEnabled;
    }

    await this.db.update(appSettings).set(patch).where(eq(appSettings.id, 1));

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

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "settings",
      entityId: input.actorUserId,
      summary: "Actualizó configuración de correo Gmail",
      metadata: {
        adminEmail: row?.adminEmail ?? null,
        emailRemindersEnabled: row?.emailRemindersEnabled ?? true,
        gmailConfigured: Boolean(row?.gmailAppPassword?.trim()),
        passwordUpdated: input.gmailAppPassword !== undefined,
      },
    });

    return {
      adminEmail: row?.adminEmail ?? null,
      emailRemindersEnabled: row?.emailRemindersEnabled ?? true,
      gmailConfigured: Boolean(row?.gmailAppPassword?.trim()),
    };
  }
}
