import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  inputClassName,
  Modal,
  PageHeader,
  Panel,
  PanelBody,
  selectClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import { apiRequest, apiRequestBlob, ApiError } from "../lib/api";
import { userHas } from "../lib/auth";
import type { TenantDto } from "../types/tenant";
import {
  TENANT_DOCUMENT_CATEGORIES,
  type TenantDocumentCategory,
  type TenantDocumentDto,
} from "../types/tenantDocument";

const CATEGORY_LABEL: Record<TenantDocumentCategory, MessageKey> = {
  contrato: "pages.expediente.catContrato",
  carta_trabajo: "pages.expediente.catCarta",
  identificacion: "pages.expediente.catId",
  garantia: "pages.expediente.catGarantia",
  otro: "pages.expediente.catOtro",
};

const MAX_BYTES = 15 * 1024 * 1024;

/**
 * Read a File as base64 (no data: prefix).
 */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      const comma = raw.indexOf(",");
      resolve(comma >= 0 ? raw.slice(comma + 1) : raw);
    };
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageMime(mime: string): boolean {
  return mime.startsWith("image/");
}

function isPdfMime(mime: string): boolean {
  return mime.includes("pdf");
}

/**
 * Grid thumbnail: real image preview when possible; localized type badge otherwise.
 */
function DocThumb({
  doc,
  tenantId,
  token,
  labelPdf,
  labelImage,
  labelFile,
}: {
  doc: TenantDocumentDto;
  tenantId: string;
  token: string;
  labelPdf: string;
  labelImage: string;
  labelFile: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!isImageMime(doc.mimeType)) return;
    let url: string | null = null;
    let cancelled = false;
    void apiRequestBlob(
      `/api/tenants/${tenantId}/documents/${doc.id}/content`,
      token,
    ).then(({ blob }) => {
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setSrc(url);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id, doc.mimeType, tenantId, token]);

  const typeLabel = isPdfMime(doc.mimeType)
    ? labelPdf
    : isImageMime(doc.mimeType)
      ? labelImage
      : labelFile;

  return (
    <div
      className="relative mb-2.5 grid h-[110px] place-items-center overflow-hidden rounded-[10px] border border-[var(--line)] bg-[color-mix(in_srgb,var(--green-100)_40%,var(--surface))] text-xs font-extrabold tracking-wide text-[var(--green-800)] dark:bg-[color-mix(in_srgb,var(--green-800)_40%,var(--surface))] dark:text-[var(--cream-100)]"
      aria-hidden
    >
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <span>{typeLabel}</span>
      )}
    </div>
  );
}

/**
 * Tenant dossier: scan/upload contracts and support docs, preview in-app.
 */
export function ExpedientePage() {
  const { tenantId = "" } = useParams<{ tenantId: string }>();
  const { token, user } = useAuth();
  const { t, locale } = useLocale();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const canUpload = userHas(user, "tenants.update");
  const canView = userHas(user, "tenants.view") || canUpload;

  const [tenant, setTenant] = useState<TenantDto | null>(null);
  const [docs, setDocs] = useState<TenantDocumentDto[]>([]);
  const [category, setCategory] = useState<"all" | TenantDocumentCategory>(
    "all",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [addCategory, setAddCategory] =
    useState<TenantDocumentCategory>("contrato");
  const [addTitle, setAddTitle] = useState("");
  const [addNotes, setAddNotes] = useState("");
  const [addFile, setAddFile] = useState<File | null>(null);

  const [viewer, setViewer] = useState<TenantDocumentDto | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TenantDocumentDto | null>(
    null,
  );

  const filtered = useMemo(() => {
    if (category === "all") return docs;
    return docs.filter((d) => d.category === category);
  }, [docs, category]);

  useEffect(() => {
    if (!token || !tenantId || !canView) return;
    let cancelled = false;
    void (async () => {
      const [tenantsRes, docsRes] = await Promise.all([
        apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
        apiRequest<{ items: TenantDocumentDto[] }>(
          `/api/tenants/${tenantId}/documents`,
          { token },
        ),
      ]);
      if (cancelled) return;
      setTenant(tenantsRes.items.find((x) => x.id === tenantId) ?? null);
      setDocs(docsRes.items);
    })().catch((err) => {
      if (cancelled) return;
      const msg =
        err instanceof ApiError ? err.message : t("pages.expediente.loadError");
      setError(msg);
      toast.error(msg);
    });
    return () => {
      cancelled = true;
    };
  }, [token, tenantId, canView, t, toast]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function reloadDocs() {
    if (!token || !tenantId) return;
    const docsRes = await apiRequest<{ items: TenantDocumentDto[] }>(
      `/api/tenants/${tenantId}/documents`,
      { token },
    );
    setDocs(docsRes.items);
  }

  async function openViewer(doc: TenantDocumentDto) {
    if (!token) return;
    setBusy(true);
    setError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setViewer(doc);
    try {
      const { blob, mimeType } = await apiRequestBlob(
        `/api/tenants/${tenantId}/documents/${doc.id}/content`,
        token,
      );
      setPreviewMime(mimeType);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      setViewer(null);
      throw err;
    } finally {
      setBusy(false);
    }
  }

  function guessMime(file: File): string {
    if (file.type) return file.type;
    if (/\.heic$/i.test(file.name)) return "image/heic";
    if (/\.heif$/i.test(file.name)) return "image/heif";
    if (/\.pdf$/i.test(file.name)) return "application/pdf";
    if (/\.png$/i.test(file.name)) return "image/png";
    if (/\.jpe?g$/i.test(file.name)) return "image/jpeg";
    if (/\.webp$/i.test(file.name)) return "image/webp";
    return "application/octet-stream";
  }

  function closeViewer() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewMime(null);
    setViewer(null);
  }

  async function onSaveDocument() {
    if (!token || !tenantId || !addFile) return;
    if (!addTitle.trim()) {
      setError(t("pages.expediente.titleRequired"));
      return;
    }
    if (addFile.size > MAX_BYTES) {
      setError(t("pages.expediente.fileTooLarge"));
      return;
    }
    setBusy(true);
    setError(null);
    const contentBase64 = await fileToBase64(addFile);
    await apiRequest(`/api/tenants/${tenantId}/documents`, {
      method: "POST",
      token,
      body: {
        category: addCategory,
        title: addTitle.trim(),
        notes: addNotes.trim() || null,
        filename: addFile.name,
        contentBase64,
        mimeType: guessMime(addFile),
      },
    });
    toast.success(t("pages.expediente.saved"));
    const savedCategory = addCategory;
    setAddFile(null);
    setAddTitle("");
    setAddNotes("");
    setAddCategory("contrato");
    setBusy(false);
    setShowAdd(false);
    setCategory(savedCategory);
    await reloadDocs();
  }

  async function onDeleteDocument() {
    if (!token || !tenantId || !deleteTarget) return;
    setBusy(true);
    setError(null);
    await apiRequest(`/api/tenants/${tenantId}/documents/${deleteTarget.id}`, {
      method: "DELETE",
      token,
    });
    toast.success(t("pages.expediente.deleted"));
    if (viewer?.id === deleteTarget.id) closeViewer();
    setDeleteTarget(null);
    await reloadDocs();
    setBusy(false);
  }

  async function downloadCurrent() {
    if (!previewUrl || !viewer) return;
    const a = document.createElement("a");
    a.href = previewUrl;
    a.download = viewer.originalName;
    a.click();
  }

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={t("pages.expediente.title")}
          description={t("pages.expediente.noAccess")}
        />
        <BtnGhost type="button" onClick={() => void navigate("/inquilinos")}>
          {t("pages.expediente.back")}
        </BtnGhost>
      </div>
    );
  }

  const dateFmt = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString(locale === "en" ? "en-GB" : "es-DO", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-4" data-testid="expediente-page">
      <PageHeader
        title={t("pages.expediente.title")}
        description={t("pages.expediente.subtitle")}
        actions={
          <div className="flex flex-wrap gap-2">
            <BtnGhost
              type="button"
              onClick={() => void navigate("/inquilinos")}
            >
              {t("pages.expediente.back")}
            </BtnGhost>
            {canUpload ? (
              <BtnPrimary
                type="button"
                data-testid="expediente-add"
                onClick={() => {
                  setShowAdd(true);
                  setError(null);
                }}
              >
                {t("pages.expediente.add")}
              </BtnPrimary>
            ) : null}
          </div>
        }
      />

      {error ? (
        <p
          className="rounded-xl border border-[color-mix(in_srgb,var(--danger)_35%,var(--line))] bg-[color-mix(in_srgb,var(--danger)_10%,var(--surface))] px-3.5 py-2.5 text-sm font-semibold text-[var(--danger)]"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--green-100)_55%,var(--surface))] px-4 py-3.5 dark:bg-[color-mix(in_srgb,var(--green-800)_28%,var(--surface))]"
        data-testid="expediente-tenant-banner"
      >
        <div>
          <h2 className="font-brand text-xl text-[var(--green-900)] dark:text-[var(--cream-100)]">
            {tenant?.fullName ?? "…"}
          </h2>
          <p className="mt-0.5 text-sm font-semibold text-[var(--muted)]">
            {tenant
              ? t("pages.expediente.tenantMeta", {
                  apt: tenant.apartment,
                  section: tenant.section,
                })
              : t("pages.expediente.loadingTenant")}
          </p>
        </div>
        <span className="rounded-full bg-[var(--green-100)] px-2.5 py-1 text-xs font-extrabold text-[var(--green-800)] dark:bg-[color-mix(in_srgb,var(--green-700)_35%,transparent)] dark:text-[var(--cream-100)]">
          {category === "all" || filtered.length === docs.length
            ? t("pages.expediente.docCount", { n: String(docs.length) })
            : t("pages.expediente.docCountFiltered", {
                visible: String(filtered.length),
                total: String(docs.length),
              })}
        </span>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label={t("pages.expediente.filterAria")}
      >
        <button
          type="button"
          role="tab"
          aria-selected={category === "all"}
          data-testid="expediente-filter-all"
          className={`rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
            category === "all"
              ? "border-[var(--green-700)] bg-[var(--green-700)] text-white"
              : "border-[var(--line)] bg-[var(--field)] text-[var(--muted)] hover:border-[var(--green-700)]"
          }`}
          onClick={() => setCategory("all")}
        >
          {t("common.all")}
        </button>
        {TENANT_DOCUMENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={category === cat}
            data-testid={`expediente-filter-${cat}`}
            className={`rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
              category === cat
                ? "border-[var(--green-700)] bg-[var(--green-700)] text-white"
                : "border-[var(--line)] bg-[var(--field)] text-[var(--muted)] hover:border-[var(--green-700)]"
            }`}
            onClick={() => setCategory(cat)}
          >
            {t(CATEGORY_LABEL[cat])}
          </button>
        ))}
      </div>

      <Panel>
        <PanelBody>
          {filtered.length === 0 ? (
            <div className="space-y-3 py-10 text-center">
              <p
                className="text-sm font-semibold text-[var(--muted)]"
                data-testid="expediente-empty"
              >
                {t("pages.expediente.empty")}
              </p>
              {docs.length > 0 && category !== "all" ? (
                <BtnGhost
                  type="button"
                  data-testid="expediente-show-all"
                  onClick={() => setCategory("all")}
                >
                  {t("common.all")} ({docs.length})
                </BtnGhost>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  data-testid={`expediente-doc-${doc.id}`}
                  className="rounded-2xl border border-[var(--line)] bg-[var(--field)] p-3 text-left transition hover:border-[color-mix(in_srgb,var(--gold-500)_55%,var(--line))] hover:shadow-[0_0_0_2px_color-mix(in_srgb,var(--gold-500)_18%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--green-700)]"
                  onClick={() =>
                    void openViewer(doc).catch((err) => {
                      const msg =
                        err instanceof ApiError
                          ? err.message
                          : t("pages.expediente.loadError");
                      setError(msg);
                      toast.error(msg);
                      setBusy(false);
                    })
                  }
                >
                  {token ? (
                    <DocThumb
                      doc={doc}
                      tenantId={tenantId}
                      token={token}
                      labelPdf={t("pages.expediente.thumbPdf")}
                      labelImage={t("pages.expediente.thumbImage")}
                      labelFile={t("pages.expediente.thumbFile")}
                    />
                  ) : null}
                  <h3
                    className="text-sm font-bold text-[var(--ink)]"
                    data-testid={`expediente-doc-name-${doc.id}`}
                  >
                    {doc.title}
                  </h3>
                  <p
                    className="mt-0.5 truncate text-xs font-semibold text-[var(--ink)]/80"
                    title={doc.originalName}
                  >
                    {doc.originalName}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[var(--muted)]">
                    {t(CATEGORY_LABEL[doc.category])} · {dateFmt(doc.createdAt)}{" "}
                    · {formatBytes(doc.sizeBytes)}
                  </p>
                </button>
              ))}
              {canUpload && category === "all" ? (
                <button
                  type="button"
                  data-testid="expediente-add-card"
                  className="rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--green-700)_45%,var(--line))] bg-[color-mix(in_srgb,var(--green-100)_35%,var(--surface))] p-3 text-left dark:bg-[color-mix(in_srgb,var(--green-800)_22%,var(--surface))]"
                  onClick={() => setShowAdd(true)}
                >
                  <div className="mb-2.5 grid h-[110px] place-items-center rounded-[10px] border border-dashed border-[var(--line)] text-2xl font-extrabold text-[var(--green-700)] dark:text-[var(--cream-100)]">
                    +
                  </div>
                  <h3 className="text-sm font-bold text-[var(--ink)]">
                    {t("pages.expediente.add")}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-[var(--muted)]">
                    {t("pages.expediente.addHint")}
                  </p>
                </button>
              ) : null}
            </div>
          )}
        </PanelBody>
      </Panel>

      <Modal
        open={showAdd}
        title={t("pages.expediente.add")}
        onClose={() => !busy && setShowAdd(false)}
      >
        <div className="space-y-3">
          <Field label={t("pages.expediente.fieldCategory")} htmlFor="exp-cat">
            <select
              id="exp-cat"
              className={selectClassName()}
              value={addCategory}
              onChange={(e) =>
                setAddCategory(e.target.value as TenantDocumentCategory)
              }
            >
              {TENANT_DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(CATEGORY_LABEL[cat])}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("pages.expediente.fieldTitle")} htmlFor="exp-title">
            <input
              id="exp-title"
              className={inputClassName()}
              value={addTitle}
              data-testid="expediente-title-input"
              onChange={(e) => setAddTitle(e.target.value)}
            />
          </Field>
          <Field label={t("pages.expediente.fieldNotes")} htmlFor="exp-notes">
            <textarea
              id="exp-notes"
              className={inputClassName()}
              rows={2}
              value={addNotes}
              onChange={(e) => setAddNotes(e.target.value)}
            />
          </Field>
          <Field label={t("pages.expediente.fieldFile")} htmlFor="exp-file">
            <input
              id="exp-file"
              ref={fileRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/*"
              data-testid="expediente-file-input"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setAddFile(f);
                if (f && !addTitle.trim()) {
                  setAddTitle(f.name.replace(/\.[^.]+$/, ""));
                }
              }}
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <BtnPrimary
                type="button"
                data-testid="expediente-choose-file"
                onClick={() => fileRef.current?.click()}
              >
                {t("pages.expediente.chooseFile")}
              </BtnPrimary>
              <span
                className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--muted)]"
                data-testid="expediente-file-label"
              >
                {addFile
                  ? `${addFile.name} · ${formatBytes(addFile.size)}`
                  : t("pages.expediente.noFileChosen")}
              </span>
            </div>
          </Field>
          <div className="flex justify-end gap-2 border-t border-[var(--line)] pt-3">
            <BtnGhost
              type="button"
              disabled={busy}
              onClick={() => setShowAdd(false)}
            >
              {t("common.cancel")}
            </BtnGhost>
            <BtnPrimary
              type="button"
              data-testid="expediente-save"
              disabled={busy || !addFile}
              onClick={() =>
                void onSaveDocument().catch((err) => {
                  const msg =
                    err instanceof ApiError
                      ? err.message
                      : t("pages.expediente.saveError");
                  setError(msg);
                  toast.error(msg);
                  setBusy(false);
                })
              }
            >
              {t("pages.expediente.save")}
            </BtnPrimary>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(viewer)}
        title={viewer?.title ?? t("pages.expediente.title")}
        onClose={() => !busy && closeViewer()}
        size="lg"
      >
        {viewer ? (
          <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
            <div
              className="min-h-[320px] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--field)]"
              data-testid="expediente-preview"
            >
              {previewUrl && previewMime?.startsWith("image/") ? (
                <img
                  src={previewUrl}
                  alt={viewer.title}
                  className="max-h-[70vh] w-full object-contain"
                />
              ) : previewUrl && previewMime?.includes("pdf") ? (
                <iframe
                  title={viewer.title}
                  src={previewUrl}
                  className="h-[70vh] w-full border-0"
                />
              ) : previewUrl ? (
                <div className="grid h-[320px] place-items-center p-6 text-center text-sm font-semibold text-[var(--muted)]">
                  {t("pages.expediente.previewUnsupported")}
                  <BtnPrimary
                    type="button"
                    className="mt-3"
                    onClick={() => void downloadCurrent()}
                  >
                    {t("pages.expediente.download")}
                  </BtnPrimary>
                </div>
              ) : (
                <div className="grid h-[320px] place-items-center text-sm font-semibold text-[var(--muted)]">
                  {busy ? t("common.loading") : "…"}
                </div>
              )}
            </div>
            <aside className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] p-3.5">
              <dl className="space-y-2.5 text-sm">
                <div>
                  <dt className="text-[0.72rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                    {t("pages.expediente.fieldCategory")}
                  </dt>
                  <dd className="font-bold text-[var(--ink)]">
                    {t(CATEGORY_LABEL[viewer.category])}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.72rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                    {t("pages.expediente.metaFile")}
                  </dt>
                  <dd className="font-bold text-[var(--ink)]">
                    {viewer.originalName} · {formatBytes(viewer.sizeBytes)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.72rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                    {t("pages.expediente.metaDate")}
                  </dt>
                  <dd className="font-bold text-[var(--ink)]">
                    {dateFmt(viewer.createdAt)}
                  </dd>
                </div>
                {viewer.notes ? (
                  <div>
                    <dt className="text-[0.72rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                      {t("pages.expediente.fieldNotes")}
                    </dt>
                    <dd className="font-bold text-[var(--ink)]">
                      {viewer.notes}
                    </dd>
                  </div>
                ) : null}
              </dl>
              <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
                <BtnPrimary
                  type="button"
                  onClick={() => void downloadCurrent()}
                >
                  {t("pages.expediente.download")}
                </BtnPrimary>
                {canUpload ? (
                  <BtnGhost
                    type="button"
                    data-testid="expediente-delete"
                    onClick={() => setDeleteTarget(viewer)}
                  >
                    {t("common.delete")}
                  </BtnGhost>
                ) : null}
              </div>
            </aside>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title={t("pages.expediente.deleteTitle")}
        onClose={() => !busy && setDeleteTarget(null)}
      >
        <p className="text-sm font-semibold text-[var(--muted)]">
          {t("pages.expediente.deleteConfirm", {
            title: deleteTarget?.title ?? "",
          })}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <BtnGhost
            type="button"
            disabled={busy}
            onClick={() => setDeleteTarget(null)}
          >
            {t("common.cancel")}
          </BtnGhost>
          <BtnPrimary
            type="button"
            data-testid="expediente-delete-confirm"
            disabled={busy}
            onClick={() =>
              void onDeleteDocument().catch((err) => {
                const msg =
                  err instanceof ApiError
                    ? err.message
                    : t("pages.expediente.deleteError");
                setError(msg);
                toast.error(msg);
                setBusy(false);
              })
            }
          >
            {t("common.delete")}
          </BtnPrimary>
        </div>
      </Modal>
    </div>
  );
}
