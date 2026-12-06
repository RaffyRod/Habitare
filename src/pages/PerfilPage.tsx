import { useEffect, useRef, useState } from "react";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  FormSection,
  inputClassName,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { roleDisplayLabel, type AuthUser } from "../lib/auth";
import {
  clearUserAvatar,
  loadUserAvatar,
  saveUserAvatar,
} from "../lib/userAvatar";

type ProfileResponse = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: AuthUser["role"];
  permissions?: AuthUser["permissions"];
};

export function PerfilPage() {
  const { user, token, setUser, setSession } = useAuth();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState(user?.username ?? "");
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() =>
    loadUserAvatar(user?.id),
  );
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username);
    setDisplayName(user.displayName);
    setEmail(user.email ?? "");
    setAvatarUrl(loadUserAvatar(user.id));
  }, [user]);

  useEffect(() => {
    if (!token || !user) return;
    let cancelled = false;
    void apiRequest<ProfileResponse>("/api/auth/me", { token }).then((me) => {
      if (cancelled) return;
      setUser({
        id: me.id,
        username: me.username,
        displayName: me.displayName,
        email: me.email,
        role: me.role,
        permissions: me.permissions ?? user.permissions,
      });
      setDisplayName(me.displayName);
      setEmail(me.email ?? "");
    });
    return () => {
      cancelled = true;
    };
  }, [token, user?.id, setUser]);

  function onAvatarFile(file: File) {
    if (!user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("La foto debe ser PNG o JPG");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("La foto supera 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      saveUserAvatar(user.id, dataUrl);
      setAvatarUrl(dataUrl);
      toast.success("Foto de perfil actualizada");
    };
    reader.readAsDataURL(file);
  }

  function saveProfile() {
    if (!token || !user) return;
    if (newPassword && newPassword !== confirmPassword) {
      setFormError("Las contraseñas nuevas no coinciden");
      toast.error("Las contraseñas nuevas no coinciden");
      return;
    }
    setBusy(true);
    setFormError(null);
    const body: {
      username: string;
      displayName: string;
      email: string | null;
      currentPassword?: string;
      newPassword?: string;
    } = {
      username: username.trim().toLowerCase(),
      displayName: displayName.trim(),
      email: email.trim() || null,
    };
    if (newPassword) {
      body.currentPassword = currentPassword;
      body.newPassword = newPassword;
    }

    void apiRequest<ProfileResponse & { token?: string }>("/api/auth/me", {
      method: "PATCH",
      token,
      body,
    })
      .then((me) => {
        const nextUser = {
          id: me.id,
          username: me.username,
          displayName: me.displayName,
          email: me.email,
          role: me.role,
          permissions: me.permissions ?? user.permissions,
        };
        if (me.token) setSession(nextUser, me.token);
        else setUser(nextUser);
        setUsername(me.username);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        toast.success(
          newPassword
            ? "Perfil y contraseña actualizados"
            : "Perfil guardado",
        );
      })
      .catch((err: Error) => {
        setFormError(err.message);
        toast.error(err.message);
      })
      .finally(() => setBusy(false));
  }

  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "U";

  return (
    <div>
      <PageHeader
        title="Mi perfil"
        description="Usuario de login, nombre, correo, foto y contraseña"
      />

      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <Panel>
          <PanelHead title="Foto" />
          <PanelBody className="flex flex-col items-center gap-4 text-center">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Foto de perfil"
                className="h-28 w-28 rounded-full border-2 border-[var(--gold-500)] object-cover"
              />
            ) : (
              <div className="flex h-28 w-28 items-center justify-center rounded-full bg-[var(--gold-500)] text-3xl font-bold text-[var(--green-900)]">
                {initials}
              </div>
            )}
            <div>
              <strong className="block font-brand text-xl">
                {displayName || user?.displayName}
              </strong>
              <span className="text-sm text-[var(--muted)]">
                @{user?.username} · {user ? roleDisplayLabel(user.role) : ""}
              </span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) onAvatarFile(file);
              }}
            />
            <div className="flex flex-wrap justify-center gap-2">
              <BtnPrimary
                type="button"
                className="!px-3 !py-2 text-xs"
                onClick={() => fileRef.current?.click()}
              >
                Cambiar foto
              </BtnPrimary>
              {avatarUrl && user ? (
                <BtnGhost
                  type="button"
                  className="!px-3 !py-2 text-xs"
                  onClick={() => {
                    clearUserAvatar(user.id);
                    setAvatarUrl(null);
                    toast.info("Foto restablecida a iniciales");
                  }}
                >
                  Quitar foto
                </BtnGhost>
              ) : null}
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHead title="Datos de la cuenta" />
          <PanelBody>
            {formError ? (
              <p className="mb-3 text-sm font-semibold text-red-700" role="alert">
                {formError}
              </p>
            ) : null}
            <form
              className="grid gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                saveProfile();
              }}
            >
              <FormSection title="Identidad">
                <Field label="Usuario (login)" htmlFor="pf-user">
                  <input
                    id="pf-user"
                    className={inputClassName()}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    minLength={3}
                    autoComplete="username"
                  />
                </Field>
                <Field label="Nombre completo" htmlFor="pf-name">
                  <input
                    id="pf-name"
                    className={inputClassName()}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Correo" htmlFor="pf-email">
                  <input
                    id="pf-email"
                    type="email"
                    className={inputClassName()}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="opcional"
                  />
                </Field>
              </FormSection>

              <FormSection title="Cambiar contraseña">
                <Field label="Contraseña actual" htmlFor="pf-cur">
                  <input
                    id="pf-cur"
                    type="password"
                    className={inputClassName()}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nueva contraseña" htmlFor="pf-new">
                    <input
                      id="pf-new"
                      type="password"
                      className={inputClassName()}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field label="Confirmar nueva" htmlFor="pf-confirm">
                    <input
                      id="pf-confirm"
                      type="password"
                      className={inputClassName()}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </Field>
                </div>
                <p className="text-xs text-[var(--muted)]">
                  Déjalas vacías si solo quieres actualizar usuario, nombre o
                  correo.
                </p>
              </FormSection>

              <div className="mt-4 flex justify-end gap-2 border-t border-[var(--line)] pt-4">
                <BtnPrimary type="submit" disabled={busy}>
                  {busy ? "Guardando…" : "Guardar perfil"}
                </BtnPrimary>
              </div>
            </form>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
