import { useRef, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { consumeAuthReason } from "../lib/api";
import { canAccessPath, homePathFor } from "../lib/pageAccess";
import {
  consumePostLoginPath,
  pathForAccessCheck,
} from "../lib/postLoginReturn";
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
  } else if (!isSetupComplete()) {
    return "/setup";
  }

  const remembered = consumePostLoginPath();
  if (remembered && canAccessPath(user, pathForAccessCheck(remembered))) {
    return remembered;
  }
  return homePathFor(user);
}

export function LoginPage() {
  const { user, login } = useAuth();
  const { t } = useLocale();
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(() => consumeAuthReason());
  const [pending, setPending] = useState(false);
  /** Avoid racing home redirect while onSubmit restores the pre-sleep path. */
  const suppressAuthRedirect = useRef(false);

  if (user && !suppressAuthRedirect.current) {
    return <Navigate to={homePathFor(user)} replace />;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    suppressAuthRedirect.current = true;
    setPending(true);
    setError(null);
    const result = await login(username, password);
    if (!result.ok) {
      suppressAuthRedirect.current = false;
      setPending(false);
      setError(result.error);
      return;
    }
    const next = await postLoginPath(result.user);
    setPending(false);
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
        <p className="mb-6 mt-1 text-center text-sm text-[var(--muted)]">
          {t("login.subtitle")}
        </p>

        <form className="grid gap-4" onSubmit={onSubmit} noValidate>
          <div className="grid gap-1.5">
            <label
              htmlFor="user"
              className="field-label font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]"
            >
              {t("login.username")}
            </label>
            <input
              id="user"
              name="user"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--field)] px-3 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--green-700)]"
              required
            />
          </div>
          <div className="grid gap-1.5">
            <label
              htmlFor="pass"
              className="field-label font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]"
            >
              {t("login.password")}
            </label>
            <input
              id="pass"
              name="pass"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--field)] px-3 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--green-700)]"
              required
            />
            <label className="mt-1 inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--muted)]">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--line)] accent-[var(--green-700)]"
              />
              {t("login.showPassword")}
            </label>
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
            {pending ? t("login.pending") : t("login.submit")}
          </button>
        </form>
      </div>
    </main>
  );
}
