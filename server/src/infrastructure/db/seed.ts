import { and, eq, inArray } from "drizzle-orm";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { defaultPermissionsForRole } from "../../domain/permissionCatalog.js";
import { loadEnv } from "../config/env.js";
import { Argon2PasswordHasher } from "../security/Argon2PasswordHasher.js";
import { createDb } from "./client.js";
import { ALL_CHAT_PERSONAS } from "./qaPersonas.js";
import {
  appSettings,
  tenants,
  units,
  userPermissions,
  users,
  workGroups,
} from "./schema.js";
import { PostgresUserRepository } from "./PostgresUserRepository.js";

async function main() {
  const env = loadEnv();
  const { db, client } = createDb(env.DATABASE_URL);
  const userRepo = new PostgresUserRepository(db);
  const hasher = new Argon2PasswordHasher();
  const lockedPermissionUsers = new Set<string>();

  async function syncPermissions(
    userId: string,
    username: string,
    desired: PermissionKey[],
  ) {
    const grants = await db
      .select({
        id: userPermissions.id,
        permission: userPermissions.permission,
      })
      .from(userPermissions)
      .where(eq(userPermissions.userId, userId));
    const owned = new Set(grants.map((g) => g.permission));
    const want = new Set(desired);
    const missing = desired.filter((p) => !owned.has(p));
    const extra = grants.filter(
      (g) => !want.has(g.permission as PermissionKey),
    );
    if (missing.length > 0) {
      await db.insert(userPermissions).values(
        missing.map((permission) => ({
          userId,
          permission,
          grantedByUserId: userId,
        })),
      );
    }
    if (extra.length > 0) {
      await db.delete(userPermissions).where(
        and(
          eq(userPermissions.userId, userId),
          inArray(
            userPermissions.id,
            extra.map((e) => e.id),
          ),
        ),
      );
    }
    if (missing.length > 0 || extra.length > 0) {
      console.log(
        `Synced permissions for ${username} (+${missing.length}/-${extra.length}).`,
      );
    }
  }

  async function ensureUser(input: {
    username: string;
    displayName: string;
    password: string;
    role: "super_admin" | "admin" | "subadmin" | "operator";
    email?: string;
    permissions?: PermissionKey[];
  }) {
    const desired = input.permissions ?? defaultPermissionsForRole(input.role);
    if (input.permissions) lockedPermissionUsers.add(input.username);

    const found = await userRepo.findByUsername(input.username);
    if (found) {
      if (found.role !== input.role) {
        await db
          .update(users)
          .set({
            role: input.role,
            displayName: input.displayName,
            updatedAt: new Date(),
          })
          .where(eq(users.id, found.id));
        console.log(`Aligned role for ${input.username} → ${input.role}.`);
      }
      await syncPermissions(found.id, input.username, desired);
      return found;
    }
    const passwordHash = await hasher.hash(input.password);
    const created = await userRepo.create({
      username: input.username,
      displayName: input.displayName,
      email: input.email ?? `${input.username}@moretareyes.com`,
      role: input.role,
      password: input.password,
      passwordHash,
    });
    await db.insert(userPermissions).values(
      desired.map((permission) => ({
        userId: created.id,
        permission,
        grantedByUserId: created.id,
      })),
    );
    console.log(
      `Ensured user (${input.username} / ${input.password} · ${input.role}) — change in production.`,
    );
    return created;
  }

  await ensureUser({
    username: "admin",
    displayName: "Administrador",
    password: "admin123",
    role: "admin",
    email: "admin@moretareyes.com",
  });
  await ensureUser({
    username: "superadmin",
    displayName: "Super Admin",
    password: "super123",
    role: "super_admin",
    email: "admin@moretareyes.com",
  });
  await ensureUser({
    username: "subadmin",
    displayName: "Sub Administrador",
    password: "sub123",
    role: "subadmin",
  });
  await ensureUser({
    username: "operator",
    displayName: "Operador",
    password: "op123",
    role: "operator",
  });
  await ensureUser({
    username: "qa_operator",
    displayName: "QA Operador Mora",
    password: "qa_op123",
    role: "operator",
  });
  await ensureUser({
    username: "qa_subadmin",
    displayName: "QA Subadmin Mora",
    password: "qa_sub123",
    role: "subadmin",
  });

  for (const persona of ALL_CHAT_PERSONAS) {
    await ensureUser({
      username: persona.username,
      displayName: persona.displayName,
      password: persona.password,
      role: persona.role,
      permissions: persona.permissions,
    });
    console.log(`  · focus: ${persona.focus}`);
  }

  // Backfill missing role defaults (skip locked perspective users)
  const allUsers = await db.select().from(users);
  for (const user of allUsers) {
    if (lockedPermissionUsers.has(user.username)) continue;
    const grants = await db
      .select({
        id: userPermissions.id,
        permission: userPermissions.permission,
      })
      .from(userPermissions)
      .where(eq(userPermissions.userId, user.id));
    const owned = new Set(grants.map((g) => g.permission));
    const defaults = defaultPermissionsForRole(user.role);
    const missing = defaults.filter((p) => !owned.has(p));
    if (missing.length > 0) {
      await db.insert(userPermissions).values(
        missing.map((permission) => ({
          userId: user.id,
          permission,
          grantedByUserId: user.id,
        })),
      );
      console.log(
        `Backfilled ${missing.length} permissions for ${user.username}.`,
      );
    }
  }

  await db
    .insert(appSettings)
    .values({
      id: 1,
      residentialName: "Moreta Reyes Residencial",
      loginSubtitle: "Administración · Moreta Reyes Residencial",
      sidebarLabel: "Moreta Reyes",
      adminEmail: "admin@moretareyes.com",
      landlordName: "Mariel Moreta",
      landlordId: "40220532820",
      landlordPhone: "8495815572",
      defaultCity: "Santo Domingo Norte",
      residentialAddress: "Calle Penetración No. 65",
    })
    .onConflictDoNothing();

  const sampleTenants = await db.select().from(tenants).limit(1);
  if (sampleTenants.length === 0) {
    await db.insert(tenants).values([
      {
        section: "A",
        apartment: "1A",
        fullName: "Frank Encarnacion Pérez",
        phone: "8297084228",
        rentAmount: "10000",
        paymentDay: 5,
        contractExpiresOn: "2027-03-08",
        createdAt: new Date("2025-03-08T12:00:00.000Z"),
        updatedAt: new Date("2025-03-08T12:00:00.000Z"),
      },
      {
        section: "B",
        apartment: "4B",
        fullName: "Karla Noely Mateo Herrera",
        phone: "8494068359",
        rentAmount: "11000",
        paymentDay: 10,
        contractExpiresOn: "2027-11-28",
        createdAt: new Date("2025-06-01T12:00:00.000Z"),
        updatedAt: new Date("2025-06-01T12:00:00.000Z"),
      },
      {
        section: "C",
        apartment: "3C",
        fullName: "Emily Zamora",
        phone: "8099075003",
        rentAmount: "8500",
        paymentDay: 1,
        contractExpiresOn: "2027-09-15",
        createdAt: new Date("2026-10-01T12:00:00.000Z"),
        updatedAt: new Date("2026-10-01T12:00:00.000Z"),
      },
    ]);
    console.log("Seeded sample tenants.");
  } else {
    // Keep demo periods realistic if tenants already exist
    await db
      .update(tenants)
      .set({
        createdAt: new Date("2025-03-08T12:00:00.000Z"),
      })
      .where(eq(tenants.apartment, "1A"));
    await db
      .update(tenants)
      .set({
        createdAt: new Date("2025-06-01T12:00:00.000Z"),
      })
      .where(eq(tenants.apartment, "4B"));
    await db
      .update(tenants)
      .set({
        createdAt: new Date("2026-10-01T12:00:00.000Z"),
      })
      .where(eq(tenants.apartment, "3C"));
    console.log("Updated tenant createdAt for period ranges.");
  }

  const existingUnits = await db.select().from(units).limit(1);
  if (existingUnits.length === 0) {
    const tenantRows = await db.select().from(tenants);
    const fromTenants = tenantRows.map((t) => ({
      section: t.section,
      apartment: t.apartment,
      notes: `Unidad de ${t.fullName}`,
    }));
    const extras = [
      { section: "A", apartment: "2A", notes: "Disponible" },
      { section: "B", apartment: "1B", notes: "Disponible" },
      { section: "D", apartment: "1D", notes: "Disponible" },
    ];
    const seen = new Set(fromTenants.map((u) => `${u.section}:${u.apartment}`));
    const toInsert = [
      ...fromTenants,
      ...extras.filter((u) => !seen.has(`${u.section}:${u.apartment}`)),
    ];
    if (toInsert.length > 0) {
      await db.insert(units).values(toInsert);
      console.log(`Seeded ${toInsert.length} units.`);
    }
  }

  const existingGroups = await db.select().from(workGroups).limit(1);
  if (existingGroups.length === 0) {
    await db.insert(workGroups).values([
      {
        name: "Mantenimiento",
        slug: "mantenimiento",
        description:
          "Contabilidad de inversión en mantenimiento (no cobro al inquilino)",
      },
      {
        name: "Administración",
        slug: "administracion",
        description: "Gestión general del residencial",
      },
    ]);
    console.log("Seeded work groups (Mantenimiento, Administración).");
  }

  await client.end();
  console.log("Seed complete.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
