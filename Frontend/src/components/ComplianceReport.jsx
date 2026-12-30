import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  FileDown,
  ImageOff,
  ListChecks,
  PlusCircle,
  Scale,
  ShieldCheck,
  XCircle,
} from "lucide-react";

const EXTRACTED_FIELD_META = [
  { key: "product_name", label: "Product Name" },
  { key: "mrp", label: "Retail Sale Price (MRP)" },
  { key: "net_quantity", label: "Net Quantity Declaration" },
  { key: "mfg_or_import_date", label: "Month & Year of Mfg / Import" },
  { key: "manufacturer_address", label: "Manufacturer / Packer Address" },
  { key: "country_of_origin", label: "Country of Origin" },
  { key: "consumer_care", label: "Consumer Care Details" },
];

const SIDE_LABELS = ["Front / Side 1", "Back / Side 2", "Side 3"];

function formatDate(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatFieldTitle(field) {
  if (!field) return "Statutory Field";
  const matched = EXTRACTED_FIELD_META.find((m) => m.key === field.toLowerCase());
  if (matched) return matched.label;
  return field.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Normalizes violation/passed field matching so "net_quantity" matches "Net Quantity".
 */
function normalizeKey(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * 50/50 split-screen Compliance Report Inspector matching the gov-tech SaaS layout.
 * Supports multi-image label galleries (front/back/side) and print-friendly PDF export.
 */
export default function ComplianceReport({
  report,
  previewUrl = "",
  previewUrls = [],
  onBackToScanner,
  onOpenRulebook,
}) {
  const [dataViewMode, setDataViewMode] = useState("structured"); // "structured" | "json"
  const [copiedJson, setCopiedJson] = useState(false);
  const [activeImgIndex, setActiveImgIndex] = useState(0);

  const violations = useMemo(
    () => (Array.isArray(report?.violations) ? report.violations : []),
    [report]
  );
  const passedChecks = useMemo(
    () => (Array.isArray(report?.passed_checks) ? report.passed_checks : []),
    [report]
  );
  const extractedData = report?.extractedData || {};

  // Build unified image gallery supporting both new multi-image and legacy single-image scans
  const images = useMemo(() => {
    if (Array.isArray(report?.imageUrls) && report.imageUrls.length > 0) {
      return report.imageUrls;
    }
    if (Array.isArray(previewUrls) && previewUrls.length > 0) {
      return previewUrls;
    }
    const single = report?.imageUrl || previewUrl || "";
    return single ? [single] : [];
  }, [report, previewUrl, previewUrls]);

  // Reset to first side when switching to a different report
  useEffect(() => {
    setActiveImgIndex(0);
  }, [report?._id]);

  // First violation starts expanded by default; rest collapsed.
  const [expandedViolations, setExpandedViolations] = useState(() =>
    violations.length > 0 ? new Set([0]) : new Set()
  );
  // Passed checks start collapsed by default per specification.
  const [expandedPassed, setExpandedPassed] = useState(() => new Set());
  const [isPrinting, setIsPrinting] = useState(false);

  const isCompliant = report?.overall_status === "COMPLIANT";
  const score = Math.max(0, Math.min(100, Number(report?.score_percent ?? 0)));
  const productTitle = extractedData.product_name || "Unidentified Packaged Product";
  const shortId = report?._id ? `AUD-${String(report._id).slice(-6).toUpperCase()}` : "LIVE-AUDIT";
  const displayImageUrl = images[activeImgIndex] || images[0] || "";

  const violationFieldSet = useMemo(() => {
    const set = new Set();
    violations.forEach((v) => set.add(normalizeKey(v?.field)));
    return set;
  }, [violations]);

  const passedFieldSet = useMemo(() => {
    const set = new Set();
    passedChecks.forEach((p) => set.add(normalizeKey(p?.field)));
    return set;
  }, [passedChecks]);

  const toggleViolation = (index) => {
    setExpandedViolations((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const togglePassed = (index) => {
    setExpandedPassed((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const toggleAllViolations = () => {
    if (expandedViolations.size === violations.length) {
      setExpandedViolations(new Set());
    } else {
      setExpandedViolations(new Set(violations.map((_, i) => i)));
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(extractedData, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  const handleDownloadPdf = () => {
    setIsPrinting(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => setIsPrinting(false), 250);
    }, 100);
  };

  if (!report) return null;

  return (
    <div className="space-y-5">
      {/* Official Print-Only Report Header */}
      <div className="print-only hidden border-b-2 border-slate-900 pb-4 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Government of India &bull; Ministry of Consumer Affairs
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              LabelGuard AI — Compliance Audit Report
            </h1>
            <p className="text-xs text-slate-600">
              Legal Metrology (Packaged Commodities) Rules, 2011 &bull; SIH26034
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p className="font-mono font-semibold text-slate-900">{shortId}</p>
            <p>{formatDate(report.createdAt)}</p>
            <p className="mt-0.5 font-semibold text-slate-800">{report.category}</p>
          </div>
        </div>
      </div>

      {/* Screen Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToScanner}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Audit Result &amp; Inspector View
            </h2>
            <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
              {shortId}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToScanner}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-indigo-300 hover:text-indigo-700"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Scan Another Label</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            <span>Download PDF Report</span>
          </button>
        </div>
      </div>

      {/* 50/50 Split-Screen Inspector Grid */}
      <div className="print-full-width grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* LEFT PANEL: Packaging Image Gallery + Extracted Data / JSON View */}
        <div className="space-y-5">
          {/* Packaging Image Card */}
          <div className="print-break-inside-avoid print-shadow-none overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Inspected Packaging Label
                </h3>
                <p className="text-xs text-slate-500">
                  Category: {report.category || "Packaged Food"}
                </p>
              </div>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                {images.length > 1 ? `${images.length} Sides Merged` : "7 Statutory Fields"}
              </span>
            </div>

            {displayImageUrl ? (
              <div>
                <div className="relative flex max-h-[400px] min-h-[260px] items-center justify-center bg-slate-100/75 p-5">
                  <img
                    src={displayImageUrl}
                    alt={`Uploaded label ${SIDE_LABELS[activeImgIndex] || `Side ${activeImgIndex + 1}`} for ${productTitle}`}
                    className="max-h-[360px] w-auto rounded-lg object-contain shadow-sm"
                  />
                  {images.length > 1 && (
                    <span className="no-print absolute left-3 top-3 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                      {SIDE_LABELS[activeImgIndex] || `Side ${activeImgIndex + 1}`} ({activeImgIndex + 1}/{images.length})
                    </span>
                  )}
                </div>

                {/* Thumbnail Switcher for Multi-Image Scans */}
                {images.length > 1 && (
                  <div className="no-print flex items-center gap-2.5 border-t border-slate-100 bg-white px-5 py-3">
                    {images.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setActiveImgIndex(idx)}
                        className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition focus:outline-none ${
                          activeImgIndex === idx
                            ? "border-indigo-600 ring-1 ring-indigo-200"
                            : "border-slate-200 hover:border-slate-400"
                        }`}
                        title={SIDE_LABELS[idx] || `Side ${idx + 1}`}
                      >
                        <img
                          src={url}
                          alt={`Thumbnail ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-h-[200px] flex-col items-center justify-center bg-slate-50 px-6 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-200/70 text-slate-400">
                  <ImageOff className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  Original label image not archived
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Historical MongoDB records retain structured OCR declarations and RAG
                  citations without storing raw image binaries.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 bg-white px-5 py-2.5 text-xs text-slate-500">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Valid
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  Violation
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-300" />
                  Missing / Unverified
                </span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                Groq Vision OCR
              </span>
            </div>
          </div>

          {/* Toggleable Extracted Data / JSON View Card */}
          <div className="print-break-inside-avoid print-shadow-none overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                Extracted Mandatory Declarations
              </h3>

              <div className="no-print inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setDataViewMode("structured")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    dataViewMode === "structured"
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Extracted Data</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDataViewMode("json")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    dataViewMode === "json"
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>JSON View</span>
                </button>
              </div>
            </div>

            {dataViewMode === "structured" || isPrinting ? (
              <dl className="divide-y divide-slate-100">
                {EXTRACTED_FIELD_META.map(({ key, label }) => {
                  const rawValue = extractedData[key];
                  const normalized = normalizeKey(key);
                  const isViolated =
                    violationFieldSet.has(normalized) ||
                    (key === "mrp" && violationFieldSet.has("retailsaleprice")) ||
                    (key === "net_quantity" && violationFieldSet.has("netqty"));
                  const isPassed =
                    !isViolated &&
                    (passedFieldSet.has(normalized) ||
                      (Boolean(rawValue) && !isViolated));

                  return (
                    <div
                      key={key}
                      className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                    >
                      <dt className="flex items-center gap-2 text-xs font-semibold text-slate-700 sm:w-5/12">
                        {isViolated ? (
                          <XCircle
                            className="h-4 w-4 shrink-0 text-rose-500"
                            aria-label="Violation"
                          />
                        ) : !rawValue ? (
                          <AlertCircle
                            className="h-4 w-4 shrink-0 text-amber-500"
                            aria-label="Missing"
                          />
                        ) : isPassed ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-emerald-500"
                            aria-label="Valid"
                          />
                        ) : (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-slate-300"
                            aria-hidden="true"
                          />
                        )}
                        <span>{label}</span>
                      </dt>
                      <dd
                        className={`font-mono text-xs sm:w-7/12 sm:text-right ${
                          isViolated
                            ? "font-semibold text-rose-600"
                            : !rawValue
                              ? "italic text-slate-400"
                              : "text-slate-800"
                        }`}
                      >
                        {rawValue || "Not detected on label"}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            ) : (
              <div className="relative bg-slate-900 p-4">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  {copiedJson ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <pre className="thin-scrollbar max-h-[340px] overflow-auto pr-20 font-mono text-xs leading-relaxed text-emerald-300">
                  {JSON.stringify(extractedData, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Score Summary, Violations, Passed Checks & RAG Footer */}
        <div className="space-y-5">
          {/* Summary Header Card */}
          <div className="print-break-inside-avoid print-shadow-none rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                    {productTitle}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      isCompliant
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isCompliant ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                    />
                    {report.overall_status || (isCompliant ? "COMPLIANT" : "NON-COMPLIANT")}
                  </span>
                </div>

                <p className="mt-1.5 text-xs text-slate-500">
                  Category: <strong className="text-slate-700">{report.category}</strong>{" "}
                  &bull; Audited {formatDate(report.createdAt)}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-1 font-semibold text-rose-700">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    {violations.length} {violations.length === 1 ? "Violation" : "Violations"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {passedChecks.length} Passed {passedChecks.length === 1 ? "Check" : "Checks"}
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Compliance Score
                </p>
                <div className="mt-0.5 flex items-baseline gap-0.5 sm:justify-end">
                  <span
                    className={`text-4xl font-extrabold tabular-nums tracking-tight ${
                      isCompliant ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {score}
                  </span>
                  <span className="text-sm font-semibold text-slate-400">/100</span>
                </div>
              </div>
            </div>
          </div>

          {/* Violations Section (Red Expandable Cards) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-rose-100 text-rose-600">
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>Detected Rule Violations ({violations.length})</span>
              </h4>

              {violations.length > 1 && (
                <button
                  type="button"
                  onClick={toggleAllViolations}
                  className="no-print text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  {expandedViolations.size === violations.length
                    ? "Collapse all"
                    : "Expand all"}
                </button>
              )}
            </div>

            {violations.length === 0 ? (
              <div className="print-break-inside-avoid rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-800">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
                  <p className="font-semibold">
                    Zero violations detected — all audited declarations comply with Legal
                    Metrology (Packaged Commodities) Rules, 2011.
                  </p>
                </div>
              </div>
            ) : (
              violations.map((violation, index) => {
                const isExpanded = isPrinting || expandedViolations.has(index);
                return (
                  <article
                    key={`${violation.field}-${index}`}
                    className="print-break-inside-avoid overflow-hidden rounded-xl border border-rose-200 bg-white shadow-xs transition hover:border-rose-300"
                  >
                    <button
                      type="button"
                      onClick={() => toggleViolation(index)}
                      aria-expanded={isExpanded}
                      className="flex w-full items-start justify-between gap-3 border-l-4 border-l-rose-500 bg-rose-50/40 px-4 py-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose-500"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {formatFieldTitle(violation.field)}
                          </span>
                          <span className="rounded-full border border-rose-200 bg-rose-100/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-700">
                            Violation
                          </span>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-rose-700">
                          <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{violation.rule_cited || "LM (PC) Rules, 2011"}</span>
                        </p>
                      </div>

                      <span className="no-print mt-0.5 rounded-md p-1 text-rose-500">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="space-y-3 border-t border-rose-100 px-4 py-4 text-xs">
                        {/* Extracted Value */}
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                          <span className="font-semibold uppercase tracking-wide text-slate-500">
                            Extracted Value
                          </span>
                          <code className="font-mono font-semibold text-rose-600">
                            {violation.extracted_value || "Missing / Not Found"}
                          </code>
                        </div>

                        {/* Explanation */}
                        <div>
                          <p className="font-semibold text-slate-800">Explanation</p>
                          <p className="mt-1 leading-relaxed text-slate-600">
                            {violation.explanation}
                          </p>
                        </div>

                        {/* Required Action Callout */}
                        <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5">
                          <p className="font-semibold text-indigo-900">Required Action</p>
                          <p className="mt-0.5 leading-relaxed text-indigo-800">
                            {violation.required_action}
                          </p>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {/* Passed Checks Section (Collapsed Green Rows) */}
          <div className="space-y-2.5">
            <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Passed Checks ({passedChecks.length})</span>
            </h4>

            {passedChecks.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
                No individual passed checks recorded for this audit.
              </p>
            ) : (
              <div className="divide-y divide-emerald-100 overflow-hidden rounded-xl border border-emerald-200 bg-white">
                {passedChecks.map((check, index) => {
                  const isOpen = isPrinting || expandedPassed.has(index);
                  return (
                    <div
                      key={`${check.field}-${index}`}
                      className="print-break-inside-avoid"
                    >
                      <button
                        type="button"
                        onClick={() => togglePassed(index)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-emerald-50/40 focus:outline-none focus-visible:bg-emerald-50"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-emerald-500"
                            aria-hidden="true"
                          />
                          <span className="truncate text-xs font-semibold text-slate-900">
                            {formatFieldTitle(check.field)}
                          </span>
                          <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 sm:inline-flex">
                            Pass
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="hidden max-w-[180px] truncate text-[11px] font-medium text-emerald-700 md:inline">
                            {check.rule_cited}
                          </span>
                          <span className="no-print text-slate-400">
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-4 w-4" aria-hidden="true" />
                            )}
                          </span>
                        </div>
                      </button>

                      {isOpen && (
                        <div className="border-t border-emerald-100 bg-emerald-50/40 px-4 py-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-slate-600">
                              <strong className="text-slate-800">Extracted:</strong>{" "}
                              <code className="font-mono text-emerald-800">
                                {check.extracted_value}
                              </code>
                            </span>
                            <span className="font-medium text-emerald-700">
                              {check.rule_cited}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* RAG Knowledge Base Reference Footer */}
          <div className="print-break-inside-avoid rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    RAG Knowledge Base Reference
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    Audited against{" "}
                    <strong className="text-slate-800">
                      Legal Metrology (Packaged Commodities) Rules, 2011
                    </strong>{" "}
                    indexed in Pinecone (<code className="font-mono">multilingual-e5-large</code>)
                    via Groq Vision OCR (<code className="font-mono">qwen/qwen3.8-27b</code>) &amp;
                    LLM Auditor (<code className="font-mono">openai/gpt-oss-120b</code>).
                  </p>
                </div>
              </div>

              {onOpenRulebook && (
                <button
                  type="button"
                  onClick={onOpenRulebook}
                  className="no-print shrink-0 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Browse Rulebook &rarr;
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}