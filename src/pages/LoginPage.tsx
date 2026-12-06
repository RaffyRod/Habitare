import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { homePathFor } from "../lib/pageAccess";
import {
  detectPriorInstall,
  hasPriorInstall,
  isSetupComplete,
  markSetupComplete,
} from "../lib/setupState";
import appIconUrl from "../../assets/habitare-icon.svg";

async function postLoginPath(
  user: NonNullable<ReturnType<typeof useAuth>["user"]>,
): Promise<string> {
  const prior = await detectPriorInstall();
  if (hasPriorInstall(prior)) {
    markSetupComplete();
    return homePathFor(user);
  }
  if (!isSetupComplete()) return "/setup";
  return homePathFor(user);
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (user) return <Navigate to={homePathFor(user)} replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await login(username, password);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const next = await postLoginPath(result.user);
    navigate(next, { replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--line)] p-8 shadow-soft"
        style={{ background: "var(--surface)" }}
      >
        <img
          src={appIconUrl}
          alt="Habitare"
          className="mx-auto mb-4 h-24 w-24 rounded-[22%] border border-[var(--gold-500)]/60 object-cover shadow-soft"
        />
        <h1 className="text-center font-brand text-[2.75rem] font-semibold tracking-wide text-[var(--green-900)] dark:text-[var(--cream-100)]">
          Habitare
        </h1>
        <p className="mt-1 text-center text-sm text-[var(--muted)]">
          Administración · Moreta Reyes Residencial
        </p>
        <p className="mb-6 mt-2 text-center text-xs text-[var(--muted)]">
          Al abrir Habitare siempre inicia aquí
        </p>

        <form className="grid gap-4" onSubmit={onSubmit} noValidate>
          <div className="grid gap-1.5">
            <label
              htmlFor="user"
              className="field-label font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]"
            >
              Usuario
            </label>
            <input
              id="user"
              name="user"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--line)] bg-white px-3 py-2.5 outline-none focus:border-[var(--green-700)] dark:bg-[#101a16] dark:text-[#e8f2ec]"
              required
            />
          </div>
          <div className="grid gap-1.5">
            <label
              htmlFor="pass"
              className="field-label font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]"
            >
              Contraseña
            </label>
            <input
              id="pass"
              name="pass"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--line)] bg-white px-3 py-2.5 outline-none focus:border-[var(--green-700)] dark:bg-[#101a16] dark:text-[#e8f2ec]"
              required
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="text-sm font-semibold text-red-700 dark:text-red-300"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="mt-1 w-full rounded-xl bg-[var(--green-700)] px-4 py-3 text-sm font-bold text-white hover:bg-[var(--green-800)] disabled:opacity-60"
          >
            {pending ? "Entrando…" : "Iniciar sesión"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[var(--muted)]">
          API local segura · tras el login → Dashboard
        </p>
      </div>
    </main>
  );
}
