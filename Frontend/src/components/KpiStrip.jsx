import { useMemo } from "react";
import {
  AlertTriangle,
  Database,
  FileWarning,
  ShieldCheck,
} from "lucide-react";

/**
 * Formats raw snake_case or field names into crisp human-readable labels.
 */
function formatDefectLabel(field) {
  if (!field) return "No defects yet";
  const labelMap = {
    mrp: "MRP Format",
    net_quantity: "Net Quantity",
    mfg_or_import_date: "Mfg / Import Date",
    manufacturer_address: "Manufacturer Details",
    country_of_origin: "Country of Origin",
    consumer_care: "Consumer Care",
    product_name: "Product Name",
    unit_sale_price: "Unit Sale Price",
  };
  const key = field.toLowerCase().trim();
  if (labelMap[key]) return labelMap[key];
  return field
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Compact circular SVG progress ring for Compliance Score %.
 */
function ScoreProgressRing({ percent }) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 80 ? "#10B981" : clamped >= 50 ? "#4F46E5" : "#EF4444";

  return (
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 52 52" aria-hidden="true">
        <circle
          cx="26"
          cy="26"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="4.5"
        />
        <circle
          cx="26"
          cy="26"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-xs font-bold tabular-nums text-slate-900">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}

/**
 * 4-card KPI summary strip dynamically computed from live MongoDB scan history.
 */
export default function KpiStrip({
  history = [],
  backendStatus = "online", // "loading" | "online" | "offline"
  isLoading = false,
}) {
  const stats = useMemo(() => {
    const totalScans = history.length;
    if (totalScans === 0) {
      return {
        avgScore: 0,
        totalScans: 0,
        compliantCount: 0,
        nonCompliantCount: 0,
        totalViolations: 0,
        mostCommonDefect: null,
        mostCommonDefectCount: 0,
      };
    }

    let scoreSum = 0;
    let compliantCount = 0;
    let totalViolations = 0;
    const defectCounts = new Map();

    history.forEach((report) => {
      const score = Number(report?.score_percent);
      scoreSum += Number.isFinite(score) ? score : 0;

      if (report?.overall_status === "COMPLIANT") {
        compliantCount += 1;
      }

      const violations = Array.isArray(report?.violations) ? report.violations : [];
      totalViolations += violations.length;

      violations.forEach((v) => {
        const rawField = v?.field?.trim();
        if (!rawField) return;
        const normalized = rawField.toLowerCase();
        defectCounts.set(normalized, (defectCounts.get(normalized) || 0) + 1);
      });
    });

    let mostCommonDefect = null;
    let mostCommonDefectCount = 0;
    for (const [field, count] of defectCounts.entries()) {
      if (count > mostCommonDefectCount) {
        mostCommonDefect = field;
        mostCommonDefectCount = count;
      }
    }

    return {
      avgScore: Math.round((scoreSum / totalScans) * 10) / 10,
      totalScans,
      compliantCount,
      nonCompliantCount: totalScans - compliantCount,
      totalViolations,
      mostCommonDefect,
      mostCommonDefectCount,
    };
  }, [history]);

  const dbStatusMeta = {
    online: {
      label: "Online",
      dotClass: "bg-emerald-500",
      pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      subtitle: "Pinecone Index • LM Rules 2011",
    },
    loading: {
      label: "Syncing",
      dotClass: "bg-amber-500 animate-pulse",
      pillClass: "bg-amber-50 text-amber-700 border-amber-200",
      subtitle: "Checking API & MongoDB...",
    },
    offline: {
      label: "Offline",
      dotClass: "bg-rose-500",
      pillClass: "bg-rose-50 text-rose-700 border-rose-200",
      subtitle: "Start backend on port 5000",
    },
  }[backendStatus] || {
    label: "Online",
    dotClass: "bg-emerald-500",
    pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    subtitle: "Pinecone Index • LM Rules 2011",
  };

  return (
    <section
      aria-label="Compliance summary metrics"
      className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* Card 1: Compliance Score % with Circular Progress Ring */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Compliance Score
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              {isLoading ? "—" : `${stats.avgScore.toFixed(stats.totalScans ? 1 : 0)}%`}
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              {stats.totalScans > 0
                ? `${stats.compliantCount}/${stats.totalScans} pass`
                : "No scans"}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Avg across MongoDB audit history
          </p>
        </div>
        <ScoreProgressRing percent={isLoading ? 0 : stats.avgScore} />
      </div>

      {/* Card 2: Active Violations */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Active Violations
          </p>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-500">
            <FileWarning className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold tabular-nums text-slate-900">
            {isLoading ? "—" : stats.totalViolations.toLocaleString("en-IN")}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
              stats.totalViolations > 0
                ? "border-rose-200 bg-rose-50 text-rose-600"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {stats.nonCompliantCount}{" "}
            {stats.nonCompliantCount === 1 ? "flagged pack" : "flagged packs"}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          Rule 6, 7 &amp; 11 breaches detected
        </p>
      </div>

      {/* Card 3: RAG Legal DB Status */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            RAG Legal DB Status
          </p>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Database className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${dbStatusMeta.pillClass}`}
          >
            <span className={`h-2 w-2 rounded-full ${dbStatusMeta.dotClass}`} />
            {dbStatusMeta.label}
          </span>
          <span className="text-xs font-medium text-slate-500">
            Pinecone RAG
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">{dbStatusMeta.subtitle}</p>
      </div>

      {/* Card 4: Most Common Defect */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Most Common Defect
          </p>
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              stats.mostCommonDefect
                ? "bg-amber-50 text-amber-600"
                : "bg-emerald-50 text-emerald-600"
            }`}
          >
            {stats.mostCommonDefect ? (
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="truncate text-lg font-bold text-slate-900 sm:text-xl">
            {isLoading ? "—" : formatDefectLabel(stats.mostCommonDefect)}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {stats.mostCommonDefect
            ? `Cited in ${stats.mostCommonDefectCount} ${
                stats.mostCommonDefectCount === 1 ? "violation" : "violations"
              } across scans`
            : "Run a scan to track defect trends"}
        </p>
      </div>
    </section>
  );
}
