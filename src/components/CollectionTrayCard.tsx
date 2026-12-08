import defaultLogoUrl from "../../design/mocks/logo.png";
import { useLocale } from "../context/LocaleContext";
import type { TenantDto } from "../types/tenant";
import { formatRentPlain } from "../lib/collectionReminders";

type Props = {
  tenant: TenantDto;
  logoSrc?: string | null;
  nextLabel?: string | null;
  onGenerateReceipt: () => void;
  onLater: () => void;
};

/**
 * System notification style B — dark tray card for rent collection due today.
 */
export function CollectionTrayCard({
  tenant,
  logoSrc,
  nextLabel,
  onGenerateReceipt,
  onLater,
}: Props) {
  const { t } = useLocale();
  return (
    <aside
      role="status"
      aria-live="polite"
      data-testid="collection-tray"
      className="fixed bottom-4 right-4 z-[60] w-[min(340px,calc(100%-1.5rem))] animate-[habitare-tray-rise_0.5s_cubic-bezier(0.2,0.8,0.2,1)_both] rounded-[18px] p-4 text-[var(--cream-100)] shadow-[0_22px_50px_rgba(6,38,28,0.35)]"
      style={{
        background: "linear-gradient(165deg, #06261c, #0b3d2e)",
      }}
    >
      <div className="flex items-start gap-3">
        <img
          src={logoSrc || defaultLogoUrl}
          alt=""
          className="h-[42px] w-[42px] rounded-full border border-[rgba(201,168,76,0.55)] bg-white object-contain"
        />
        <div className="min-w-0">
          <span className="inline-flex items-center rounded-full bg-[#f7efd9] px-2.5 py-0.5 text-[0.72rem] font-bold text-[var(--green-800)]">
            {t("tray.collectToday")}
          </span>
          <h2 className="font-brand mt-1 text-[1.2rem] font-semibold leading-tight">
            {tenant.fullName}
          </h2>
          <p className="mt-1.5 text-[0.86rem] opacity-80">
            {t("tray.sectionAptDay", {
              section: tenant.section,
              apartment: tenant.apartment,
              day: tenant.paymentDay,
            })}
          </p>
        </div>
      </div>
      <div className="mt-2.5 rounded-xl bg-white/10 px-2.5 py-2 text-sm font-bold tracking-wide">
        {t("tray.rentAmount", { amount: formatRentPlain(tenant.rentAmount) })}
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="rounded-xl bg-gradient-to-br from-[var(--gold-500)] to-[var(--gold-600)] px-3.5 py-2.5 text-sm font-bold text-[var(--green-900)]"
          onClick={onGenerateReceipt}
        >
          {t("tray.generateReceipt")}
        </button>
        <button
          type="button"
          className="rounded-xl border border-white/30 bg-transparent px-3.5 py-2.5 text-sm font-bold text-white"
          onClick={onLater}
        >
          {t("tray.later")}
        </button>
      </div>
      {nextLabel ? (
        <p className="mt-2.5 text-[0.75rem] opacity-70">{nextLabel}</p>
      ) : null}
    </aside>
  );
}
