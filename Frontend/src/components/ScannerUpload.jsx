import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { SAMPLE_LABELS, generateSampleLabelFile } from "../utils/sampleLabels";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ACCEPTED_EXT_REGEX = /\.(jpe?g|png|webp)$/i;
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const CATEGORIES = [
  {
    value: "Packaged Food",
    hint: "Applies Rule 6 declarations & FSSAI-aligned date checks",
  },
  {
    value: "Cosmetics",
    hint: "Checks MRP format, net volume (ml/g), origin & consumer care",
  },
  {
    value: "Electronics",
    hint: "Includes importer details, country of origin & Rule 6(1)(a–f)",
  },
  {
    value: "General Retail",
    hint: "Standard Legal Metrology (Packaged Commodities) Rules, 2011",
  },
];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Drag-and-drop packaging label uploader with category selector,
 * live preview, sample label generator, and Groq Vision + Pinecone RAG loading state.
 */
export default function ScannerUpload({
  onScanSubmit,
  isScanning = false,
  onValidationError,
}) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isObjectUrl, setIsObjectUrl] = useState(false);
  const [category, setCategory] = useState("Packaged Food");
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState("");
  const [activeSampleId, setActiveSampleId] = useState(null);
  const [loadingSampleId, setLoadingSampleId] = useState(null);

  // Revoke object URLs when replaced or unmounted to avoid memory leaks.
  useEffect(() => {
    return () => {
      if (isObjectUrl && previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [isObjectUrl, previewUrl]);

  const clearSelection = useCallback(() => {
    if (isObjectUrl && previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl("");
    setIsObjectUrl(false);
    setActiveSampleId(null);
    setLocalError("");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }, [isObjectUrl, previewUrl]);

  const validateAndAttachFile = useCallback(
    (file) => {
      if (!file) return;
      const validType =
        ACCEPTED_TYPES.includes(file.type) || ACCEPTED_EXT_REGEX.test(file.name);

      if (!validType) {
        const msg =
          "Unsupported file format. Please upload a JPG, PNG, or WebP product label image.";
        setLocalError(msg);
        onValidationError?.(msg);
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        const msg = `Image exceeds the 15 MB limit (${formatBytes(
          file.size
        )}). Please compress the image and try again.`;
        setLocalError(msg);
        onValidationError?.(msg);
        return;
      }

      if (isObjectUrl && previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }

      const nextUrl = URL.createObjectURL(file);
      setSelectedFile(file);
      setPreviewUrl(nextUrl);
      setIsObjectUrl(true);
      setActiveSampleId(null);
      setLocalError("");
    },
    [isObjectUrl, previewUrl, onValidationError]
  );

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (isScanning) return;

    const file = event.dataTransfer?.files?.[0];
    validateAndAttachFile(file);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isScanning && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    validateAndAttachFile(file);
  };

  const handleLoadSample = async (sample) => {
    if (isScanning) return;
    setLoadingSampleId(sample.id);
    setLocalError("");
    try {
      const { file, previewUrl: samplePreview } =
        await generateSampleLabelFile(sample);
      if (isObjectUrl && previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(file);
      setPreviewUrl(samplePreview);
      setIsObjectUrl(false);
      setCategory(sample.category);
      setActiveSampleId(sample.id);
    } catch {
      const msg = "Could not generate sample label image. Please upload a file directly.";
      setLocalError(msg);
      onValidationError?.(msg);
    } finally {
      setLoadingSampleId(null);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedFile) {
      setLocalError("Please upload a packaging label image or pick a sample below.");
      return;
    }
    setLocalError("");
    onScanSubmit?.({ file: selectedFile, category, previewUrl });
  };

  const currentCategoryHint =
    CATEGORIES.find((c) => c.value === category)?.hint || "";

  return (
    <div className="space-y-6">
      {/* Main Upload Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-6 py-5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  Inspect Packaged Goods Label
                </h1>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Upload a front or back packaging image to verify statutory declarations against
                Legal Metrology (Packaged Commodities) Rules, 2011.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8">
          {/* Validation Error Banner */}
          {localError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <p className="flex-1 font-medium">{localError}</p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Drag & Drop Upload Zone / Preview */}
            <div className="lg:col-span-7">
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={handleFileInputChange}
                className="sr-only"
                id="label-file-input"
                disabled={isScanning}
              />

              {!previewUrl ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => !isScanning && inputRef.current?.click()}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && !isScanning) {
                      e.preventDefault();
                      inputRef.current?.click();
                    }
                  }}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  className={`flex min-h-[290px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isDragging
                      ? "border-indigo-500 bg-indigo-50/70"
                      : "border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30"
                  }`}
                >
                  <div
                    className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl transition ${
                      isDragging
                        ? "bg-indigo-600 text-white"
                        : "bg-indigo-50 text-indigo-600"
                    }`}
                  >
                    <UploadCloud className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <p className="text-base font-semibold text-slate-900">
                    Drag and drop product packaging label image
                  </p>
                  <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                    Supports JPG, PNG, or WebP up to 15 MB. Ensure MRP, Net Qty, and Consumer Care
                    text are clearly legible.
                  </p>
                  <span className="mt-5 inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-indigo-400 hover:text-indigo-600">
                    Browse Files
                  </span>
                </div>
              ) : (
                <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {/* Live Image Preview */}
                  <div className="relative flex max-h-[340px] min-h-[250px] items-center justify-center bg-slate-100/80 p-4">
                    <img
                      src={previewUrl}
                      alt="Selected product packaging label preview"
                      className="max-h-[308px] w-auto rounded-lg object-contain shadow-sm"
                    />

                    {isScanning && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/65 px-6 text-center text-white backdrop-blur-[2px]">
                        <Loader2 className="h-9 w-9 animate-spin text-indigo-300" />
                        <p className="mt-3 text-base font-semibold">
                          Analyzing ...
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-slate-200">
                          Extracting statutory fields via Vision OCR, retrieving relevant Legal
                          Metrology rules, and running compliance checks.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Attached File Metadata Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <FileImage className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {selectedFile?.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatBytes(selectedFile?.size)} &bull;{" "}
                          {activeSampleId ? "Demo Sample Label" : "Ready for inspection"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Ready
                      </span>
                      <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={isScanning}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={clearSelection}
                        disabled={isScanning}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        aria-label="Remove selected image"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Category & Scan Action Panel */}
            <div className="flex flex-col justify-between gap-6 lg:col-span-5">
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="product-category"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Product Category
                  </label>
                  <select
                    id="product-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={isScanning}
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-xs transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 disabled:opacity-60"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.value}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs text-slate-500">{currentCategoryHint}</p>
                </div>

                {/* Pipeline Breakdown */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Automated Audit Pipeline
                  </p>
                  <ol className="mt-3 space-y-2.5 text-xs text-slate-600">
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                        1
                      </span>
                      <span>
                        <strong className="font-semibold text-slate-800">Groq Vision OCR</strong>{" "}
                        extracts 7 statutory label declarations from the packaging.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                        2
                      </span>
                      <span>
                        <strong className="font-semibold text-slate-800">Pinecone RAG</strong>{" "}
                        retrieves matching Legal Metrology Rules (2011) chunks.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                        3
                      </span>
                      <span>
                        <strong className="font-semibold text-slate-800">Compliance Audit</strong>{" "}
                        scores the label, cites violations, and archives to MongoDB.
                      </span>
                    </li>
                  </ol>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="submit"
                  disabled={!selectedFile || isScanning}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:bg-slate-300 disabled:shadow-none"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Analyzing...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>Scan Item</span>
                    </>
                  )}
                </button>
                <p className="text-center text-xs text-slate-400">
                  Typical audit time: ~4–8 seconds depending on image resolution
                </p>
              </div>
            </div>
          </div>

          {/* Try a Sample Demo Buttons */}
          <div className="mt-7 border-t border-slate-100 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Try a Sample Label
              </p>
              <span className="text-xs text-slate-400">
                Generates a synthetic packaging image to test live OCR &amp; RAG
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {SAMPLE_LABELS.map((sample) => {
                const isSelected = activeSampleId === sample.id;
                const isGenerating = loadingSampleId === sample.id;
                const badgeClasses =
                  sample.badgeTone === "emerald"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : sample.badgeTone === "amber"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-rose-50 text-rose-700 border-rose-200";

                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample)}
                    disabled={isScanning || isGenerating}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-60 ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500"
                        : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {sample.label}
                      </span>
                      {isGenerating ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-600" />
                      ) : (
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClasses}`}
                        >
                          {sample.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{sample.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
