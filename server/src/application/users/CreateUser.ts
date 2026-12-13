import { ConflictError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import {
  defaultPermissionsForRole,
  expandPermissionsWithPageImplies,
  formatPageAccessSummary,
} from "../../domain/permissionCatalog.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import {
  assertActorCanGrantPermissions,
  assertCanManageUsers,
} from "../../domain/permissions.js";
import type { PasswordHasher } from "../../domain/security.js";
import type {
  CreateUserInput,
  User,
  UserRepository,
  UserRole,
} from "../../domain/user.js";
import { isPrivilegedAdmin, isSuperAdmin } from "../../domain/user.js";
import type { UserPermissionRepository } from "../../domain/userPermission.js";

/** Creatable via API — super_admin is seed-only. */
const ALLOWED_ROLES: UserRole[] = ["admin", "subadmin", "operator"];

export type CreateUserCommand = CreateUserInput & {
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
  actorPermissions?: PermissionKey[];
  /** Optional override; otherwise defaults by role. */
  permissions?: PermissionKey[];
};

export class CreateUser {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
    private readonly userPermissions: UserPermissionRepository,
  ) {}

  async execute(input: CreateUserCommand): Promise<User> {
    assertCanManageUsers(input.actorRole, input.actorPermissions);

    const username = input.username.trim().toLowerCase();
    const displayName = input.displayName.trim();
    if (!username) {
      throw new ValidationError("Usuario es obligatorio");
    }
    if (!displayName) {
      throw new ValidationError("Nombre es obligatorio");
    }
    if (!input.password || input.password.length < 6) {
      throw new ValidationError(
        "La contraseña debe tener al menos 6 caracteres",
      );
    }
    if (!ALLOWED_ROLES.includes(input.role)) {
      throw new ValidationError("Rol inválido");
    }
    if (input.role === "admin" && !isSuperAdmin(input.actorRole)) {
      throw new ValidationError(
        "Solo el super admin puede crear administradores",
      );
    }

    const existing = await this.users.findByUsername(username);
    if (existing) {
      throw new ConflictError("Ya existe un usuario con ese nombre");
    }

    const requested = expandPermissionsWithPageImplies(
      input.permissions ?? defaultPermissionsForRole(input.role),
    );
    let permissions = requested;
    if (!isPrivilegedAdmin(input.actorRole)) {
      if (input.permissions) {
        // Explicit grants must stay within the actor's own ceiling.
        assertActorCanGrantPermissions(
          input.actorRole,
          input.actorPermissions,
          requested,
        );
      } else {
        // Role defaults are clamped so delegated managers can still create users.
        const actorEffective = new Set(
          expandPermissionsWithPageImplies(input.actorPermissions ?? []),
        );
        permissions = requested.filter((key) => actorEffective.has(key));
      }
    }

    const passwordHash = await this.passwords.hash(input.password);
    const user = await this.users.create({
      username,
      displayName,
      email: input.email?.trim() || null,
      role: input.role,
      password: input.password,
      passwordHash,
    });

    const saved = await this.userPermissions.replaceForUser({
      userId: user.id,
      permissions,
      grantedByUserId: input.actorUserId,
    });

    const pagesSummary = formatPageAccessSummary(saved);
    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "user",
      entityId: user.id,
      summary:
        user.role === "admin" || user.role === "super_admin"
          ? `Creó usuario ${user.username} (${user.role}) · pantallas: Todas`
          : `Creó usuario ${user.username} (${user.role}) · pantallas: ${pagesSummary}`,
      metadata: {
        kind: "pages",
        role: user.role,
        displayName: user.displayName,
        permissions: saved,
      },
    });

    return { ...user, permissions: saved };
  }
}
