import { useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileSearch,
  History,
  ImageOff,
  Loader2,
  RefreshCw,
  ScanLine,
  Search,
} from "lucide-react";

const STATUS_OPTIONS = ["All Statuses", "COMPLIANT", "NON-COMPLIANT"];
const CATEGORY_OPTIONS = [
  "All Categories",
  "Packaged Food",
  "Cosmetics",
  "Electronics",
  "General Retail",
];

function formatDate(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatAuditId(id) {
  if (!id) return "AUD-NEW";
  return `AUD-${String(id).slice(-6).toUpperCase()}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Searchable & filterable MongoDB audit history table with CSV export
 * and direct "View Report" navigation into the split-screen inspector.
 */
export default function AuditHistory({
  history = [],
  isLoading = false,
  searchQuery = "",
  onSearchChange,
  onSelectReport,
  onRefresh,
  onStartScan,
}) {
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [categoryFilter, setCategoryFilter] = useState("All Categories");

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return history.filter((report) => {
      if (
        statusFilter !== "All Statuses" &&
        report?.overall_status !== statusFilter
      ) {
        return false;
      }

      if (
        categoryFilter !== "All Categories" &&
        report?.category !== categoryFilter
      ) {
        return false;
      }

      if (!q) return true;

      const haystack = [
        report?._id,
        formatAuditId(report?._id),
        report?.category,
        report?.overall_status,
        report?.extractedData?.product_name,
        report?.extractedData?.manufacturer_address,
        report?.extractedData?.mrp,
        ...(Array.isArray(report?.violations)
          ? report.violations.map((v) => `${v.field} ${v.rule_cited}`)
          : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [history, statusFilter, categoryFilter, searchQuery]);

  const handleExportCsv = () => {
    if (filteredReports.length === 0) return;

    const headers = [
      "Audit ID",
      "Product Name",
      "Category",
      "Status",
      "Score (%)",
      "Violations Count",
      "Passed Checks Count",
      "Date",
    ];

    const rows = filteredReports.map((report) => [
      formatAuditId(report?._id),
      report?.extractedData?.product_name || "Unidentified Product",
      report?.category || "Packaged Food",
      report?.overall_status || "UNKNOWN",
      report?.score_percent ?? 0,
      Array.isArray(report?.violations) ? report.violations.length : 0,
      Array.isArray(report?.passed_checks) ? report.passed_checks.length : 0,
      formatDate(report?.createdAt),
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((row) => row.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `labelguard-audit-history-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setStatusFilter("All Statuses");
    setCategoryFilter("All Categories");
    onSearchChange?.("");
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Audit History &amp; Reports
          </h1>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600">
            {history.length} {history.length === 1 ? "Record" : "Records"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredReports.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-6">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Filter by product name, Audit ID, rule cited, or address..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="history-category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="history-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="history-status-filter" className="sr-only">
              Filter by compliance status
            </label>
            <select
              id="history-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option === "All Statuses"
                    ? "All Statuses"
                    : option === "COMPLIANT"
                      ? "Compliant"
                      : "Non-Compliant"}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {isLoading && history.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Loading audit history from MongoDB...
            </p>
          </div>
        ) : history.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <History className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">
              No compliance scans recorded yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Upload your first packaged commodity label in Live Scanner or test a built-in
              sample to start building your audit ledger.
            </p>
            <button
              type="button"
              onClick={onStartScan}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              <span>Go to Live Scanner</span>
            </button>
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-800">
              No audit reports match your current filters
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="thin-scrollbar overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Audit ID
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Product &amp; Category
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Score
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Date
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredReports.map((report) => {
                  const isCompliant = report?.overall_status === "COMPLIANT";
                  const score = Number(report?.score_percent ?? 0);
                  const violationsCount = Array.isArray(report?.violations)
                    ? report.violations.length
                    : 0;
                  const productName =
                    report?.extractedData?.product_name || "Unidentified Packaged Product";

                  return (
                    <tr
                      key={report._id}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-semibold text-indigo-600">
                        {formatAuditId(report._id)}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {report?.imageUrl ? (
                            <img
                              src={report.imageUrl}
                              alt={productName}
                              className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-300">
                              <ImageOff className="h-4 w-4" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="max-w-xs truncate font-semibold text-slate-900">
                              {productName}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                                {report?.category || "Packaged Food"}
                              </span>
                              {violationsCount > 0 && (
                                <span className="text-rose-600">
                                  {violationsCount}{" "}
                                  {violationsCount === 1 ? "violation" : "violations"}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 text-sm font-bold tabular-nums text-slate-900">
                            {score}%
                          </span>
                          <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 sm:block">
                            <div
                              className={`h-full rounded-full ${
                                isCompliant
                                  ? "bg-emerald-500"
                                  : score >= 60
                                    ? "bg-indigo-500"
                                    : "bg-rose-500"
                              }`}
                              style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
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
                          {isCompliant ? "Compliant" : "Non-Compliant"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-xs font-medium text-slate-600">
                        {formatDate(report?.createdAt)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectReport?.(report)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View Report</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
