import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  WifiOff,
  X,
} from "lucide-react";
import Navbar from "./components/Navbar";
import KpiStrip from "./components/KpiStrip";
import ScannerUpload from "./components/ScannerUpload";
import ComplianceReport from "./components/ComplianceReport";
import AuditHistory from "./components/AuditHistory";
import LegalRulebook from "./components/LegalRulebook";
import { fetchHistory, fetchReportById, scanLabel } from "./services/api";

/**
 * Root application component for LabelGuard AI (SIH26034).
 * Coordinates navigation tabs, live scan flow, MongoDB history fetching,
 * active compliance report inspection, and global error/toast feedback.
 */
export default function App() {
  const [activeTab, setActiveTab] = useState("scanner"); // "scanner" | "history" | "rulebook"
  const [history, setHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [backendStatus, setBackendStatus] = useState("loading"); // "loading" | "online" | "offline"

  const [activeReport, setActiveReport] = useState(null);
  const [activePreviewUrl, setActivePreviewUrl] = useState("");
  const [isScanning, setIsScanning] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [errorBanner, setErrorBanner] = useState(null); // { message, isNetworkError }
  const [toast, setToast] = useState(null); // { type: "success" | "error", message }

  // Preserves uploaded label previews by ScanReport _id for the current browser session.
  const previewCacheRef = useRef(new Map());
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = "success") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Load compliance history from MongoDB via GET /api/history
  const loadHistory = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoadingHistory(true);
    }
    try {
      const records = await fetchHistory();
      setHistory(records);
      setBackendStatus("online");
      setErrorBanner((prev) => (prev?.isNetworkError ? null : prev));
    } catch (error) {
      setBackendStatus("offline");
      setErrorBanner({
        message: error.message,
        isNetworkError: Boolean(error.isNetworkError),
      });
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function hydrateHistory() {
      try {
        const records = await fetchHistory();
        if (!isMounted) return;
        setHistory(records);
        setBackendStatus("online");
      } catch (error) {
        if (!isMounted) return;
        setBackendStatus("offline");
        setErrorBanner({
          message: error.message,
          isNetworkError: Boolean(error.isNetworkError),
        });
      } finally {
        if (isMounted) {
          setIsLoadingHistory(false);
        }
      }
    }

    hydrateHistory();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handle POST /api/scan upload submission
  const handleScanSubmit = useCallback(
    async ({ file, category, previewUrl }) => {
      setIsScanning(true);
      setErrorBanner(null);

      try {
        const savedReport = await scanLabel(file, category);
        setBackendStatus("online");

        // Prefer persisted Cloudinary URL when available, keeping local preview for instant display
        const resolvedPreview = savedReport?.imageUrl || previewUrl || "";
        if (resolvedPreview && savedReport?._id) {
          previewCacheRef.current.set(savedReport._id, resolvedPreview);
        }

        setActiveReport(savedReport);
        setActivePreviewUrl(previewUrl || savedReport?.imageUrl || "");
        setActiveTab("scanner");

        // Prepend newly saved report and sync full history quietly
        setHistory((prev) => [
          savedReport,
          ...prev.filter((item) => item._id !== savedReport._id),
        ]);

        const statusLabel =
          savedReport?.overall_status === "COMPLIANT"
            ? "Compliant"
            : "Non-Compliant";
        showToast(
          `Audit complete: ${statusLabel} (${savedReport?.score_percent ?? 0}% score)`,
          "success"
        );
      } catch (error) {
        if (error.isNetworkError) {
          setBackendStatus("offline");
        }
        setErrorBanner({
          message:
            error.message || "Failed to analyze packaging label. Please try again.",
          isNetworkError: Boolean(error.isNetworkError),
        });
        showToast("Compliance scan failed. See banner for details.", "error");
      } finally {
        setIsScanning(false);
      }
    },
    [showToast]
  );

  // Open an existing report from AuditHistory via GET /api/scan/:id (with instant fallback)
  const handleSelectReport = useCallback(
    async (reportSummary) => {
      if (!reportSummary) return;
      setErrorBanner(null);

      const cachedPreview = reportSummary._id
        ? previewCacheRef.current.get(reportSummary._id) || ""
        : "";

      setActiveReport(reportSummary);
      setActivePreviewUrl(reportSummary.imageUrl || cachedPreview);
      setActiveTab("scanner");
      window.scrollTo({ top: 0, behavior: "smooth" });

      if (reportSummary._id) {
        try {
          const freshReport = await fetchReportById(reportSummary._id);
          if (freshReport) {
            setActiveReport(freshReport);
            setBackendStatus("online");
          }
        } catch {
          // Keep the summary report already in memory if refresh fails silently.
        }
      }
    },
    []
  );

  const handleTabChange = useCallback((nextTab) => {
    setActiveTab(nextTab);
    if (nextTab !== "scanner") {
      // Clear open report when switching directly to History or Rulebook
      setActiveReport(null);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleBackToScanner = useCallback(() => {
    setActiveReport(null);
    setActivePreviewUrl("");
    setActiveTab("scanner");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const isInspectingReport = activeTab === "scanner" && Boolean(activeReport);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900">
      {/* Persistent Top Navbar */}
      <Navbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        historyCount={history.length}
      />

      {/* Global Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 max-w-sm animate-[fadeIn_0.2s_ease-out]"
        >
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ${
              toast.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-emerald-200 bg-white text-slate-900"
            }`}
          >
            {toast.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Global Error / Backend Offline Banner */}
        {errorBanner && (
          <div
            role="alert"
            className="no-print flex flex-wrap items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-900 shadow-xs"
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              {errorBanner.isNetworkError ? (
                <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              )}
              <div>
                <p className="font-semibold">
                  {errorBanner.isNetworkError
                    ? "Backend API Offline"
                    : "Action Could Not Be Completed"}
                </p>
                <p className="mt-0.5 text-xs text-rose-800">
                  {errorBanner.message}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {errorBanner.isNetworkError && (
                <button
                  type="button"
                  onClick={() => loadHistory()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry Connection</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="rounded-lg p-1 text-rose-500 hover:bg-rose-100"
                aria-label="Dismiss error banner"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Top 4-Card KPI Strip (hidden during full-screen report inspector & print) */}
        {!isInspectingReport && (
          <KpiStrip
            history={history}
            backendStatus={backendStatus}
            isLoading={isLoadingHistory}
          />
        )}

        {/* Tab Content */}
        {activeTab === "scanner" &&
          (activeReport ? (
            <ComplianceReport
              report={activeReport}
              previewUrl={activePreviewUrl}
              onBackToScanner={handleBackToScanner}
              onOpenRulebook={() => handleTabChange("rulebook")}
            />
          ) : (
            <ScannerUpload
              onScanSubmit={handleScanSubmit}
              isScanning={isScanning}
              onValidationError={(msg) => showToast(msg, "error")}
            />
          ))}

        {activeTab === "history" && (
          <AuditHistory
            history={history}
            isLoading={isLoadingHistory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectReport={handleSelectReport}
            onRefresh={() => loadHistory()}
            onStartScan={() => handleTabChange("scanner")}
          />
        )}

        {activeTab === "rulebook" && (
          <LegalRulebook
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
        )}
      </main>

      {/* Subtle Institutional Footer */}
      <footer className="no-print border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <p>
            <strong className="font-semibold text-slate-700">LabelGuard AI</strong>{" "}
            &bull; Smart India Hackathon (SIH26034)
          </p>
          <p>
            Legal Metrology (Packaged Commodities) Rules, 2011 &bull; Groq Vision &amp;
            Pinecone RAG
          </p>
        </div>
      </footer>
    </div>
  );
}
