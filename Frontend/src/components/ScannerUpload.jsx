import { useCallback, useEffect, useRef, useState } from "react";
import CameraModal from "./CameraModal";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileImage,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { SAMPLE_LABELS, generateSampleLabelFile } from "../utils/sampleLabels";


const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ACCEPTED_EXT_REGEX = /\.(jpe?g|png|webp)$/i;
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_IMAGES = 3;

const SIDE_LABELS = ["Front / Side 1", "Back / Side 2", "Side 3"];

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
 * Multi-image drag-and-drop packaging label uploader (up to 3 sides: front, back, side)
 * with live webcam/camera capture, category selector, preview gallery, and sample labels.
 */
export default function ScannerUpload({
  onScanSubmit,
  isScanning = false,
  onValidationError,
}) {
  const inputRef = useRef(null);
  const itemsRef = useRef([]);

  // Array of { id, file, previewUrl, isObjectUrl }
  const [selectedItems, setSelectedItems] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [category, setCategory] = useState("Packaged Food");
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState("");
  const [activeSampleId, setActiveSampleId] = useState(null);
  const [loadingSampleId, setLoadingSampleId] = useState(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  // Keep ref in sync so unmount cleanup revokes all active object URLs.
  useEffect(() => {
    itemsRef.current = selectedItems;
  }, [selectedItems]);

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((item) => {
        if (item.isObjectUrl && item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, []);

  const clearAll = useCallback(() => {
    setSelectedItems((prev) => {
      prev.forEach((item) => {
        if (item.isObjectUrl && item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
      return [];
    });
    setActiveIndex(0);
    setActiveSampleId(null);
    setLocalError("");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }, []);

  const removeItemAt = useCallback((indexToRemove) => {
    setSelectedItems((prev) => {
      const target = prev[indexToRemove];
      if (target?.isObjectUrl && target.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const next = prev.filter((_, idx) => idx !== indexToRemove);
      setActiveIndex((curr) => {
        if (next.length === 0) return 0;
        if (curr >= next.length) return next.length - 1;
        if (curr > indexToRemove) return curr - 1;
        return curr;
      });
      return next;
    });
    setActiveSampleId(null);
    setLocalError("");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }, []);

  const validateAndAppendFiles = useCallback(
    (fileList) => {
      const incoming = Array.from(fileList || []);
      if (incoming.length === 0) return;

      const remainingSlots = MAX_IMAGES - itemsRef.current.length;
      if (remainingSlots <= 0) {
        const msg = `You can upload up to ${MAX_IMAGES} label images per scan.`;
        setLocalError(msg);
        onValidationError?.(msg);
        return;
      }

      const validItems = [];
      let errorMsg = "";

      for (const file of incoming) {
        const validType =
          ACCEPTED_TYPES.includes(file.type) ||
          ACCEPTED_EXT_REGEX.test(file.name);

        if (!validType) {
          errorMsg =
            "Unsupported file format. Please upload JPG, PNG, or WebP images.";
          continue;
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
          errorMsg = `Image "${file.name}" exceeds the 15 MB limit (${formatBytes(
            file.size
          )}).`;
          continue;
        }

        if (validItems.length >= remainingSlots) {
          errorMsg = `Maximum ${MAX_IMAGES} images allowed per scan. Extra files were skipped.`;
          break;
        }

        validItems.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
          file,
          previewUrl: URL.createObjectURL(file),
          isObjectUrl: true,
        });
      }

      if (errorMsg) {
        setLocalError(errorMsg);
        onValidationError?.(errorMsg);
      } else {
        setLocalError("");
      }

      if (validItems.length > 0) {
        setSelectedItems((prev) => {
          const next = [...prev, ...validItems];
          setActiveIndex(next.length - 1);
          return next;
        });
        setActiveSampleId(null);
      }

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    },
    [onValidationError]
  );

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (isScanning) return;

    validateAndAppendFiles(event.dataTransfer?.files);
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
    validateAndAppendFiles(event.target.files);
  };

  const handleLoadSample = async (sample) => {
    if (isScanning) return;
    setLoadingSampleId(sample.id);
    setLocalError("");
    try {
      const { file, previewUrl: samplePreview } =
        await generateSampleLabelFile(sample);

      setSelectedItems((prev) => {
        prev.forEach((item) => {
          if (item.isObjectUrl && item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
          }
        });
        return [
          {
            id: `sample-${sample.id}-${Date.now()}`,
            file,
            previewUrl: samplePreview,
            isObjectUrl: false,
          },
        ];
      });
      setActiveIndex(0);
      setCategory(sample.category);
      setActiveSampleId(sample.id);
    } catch {
      const msg =
        "Could not generate sample label image. Please upload a file directly.";
      setLocalError(msg);
      onValidationError?.(msg);
    } finally {
      setLoadingSampleId(null);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (selectedItems.length === 0) {
      setLocalError(
        "Please upload at least one packaging label image or pick a sample below."
      );
      return;
    }
    setLocalError("");
    const files = selectedItems.map((item) => item.file);
    const previewUrls = selectedItems.map((item) => item.previewUrl);

    onScanSubmit?.({
      files,
      file: files[0], // backward compatibility
      category,
      previewUrls,
      previewUrl: previewUrls[0], // backward compatibility
    });
  };

  const activeItem = selectedItems[activeIndex] || selectedItems[0] || null;
  const currentCategoryHint =
    CATEGORIES.find((c) => c.value === category)?.hint || "";
  const canAddMore = selectedItems.length < MAX_IMAGES;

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
                Upload up to 3 sides (front, back, side) of the same product to verify
                statutory declarations against Legal Metrology (Packaged Commodities) Rules, 2011.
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
            {/* Left: Drag & Drop Upload Zone / Multi-Image Preview */}
            <div className="lg:col-span-7">
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                multiple
                onChange={handleFileInputChange}
                className="sr-only"
                id="label-file-input"
                disabled={isScanning}
              />

              {selectedItems.length === 0 ? (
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
                    Drag and drop up to 3 packaging label images
                  </p>
                  <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                    Upload front &amp; back sides together (JPG, PNG, or WebP, max 15 MB each).
                    All extracted fields are merged automatically.
                  </p>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <span className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-indigo-400 hover:text-indigo-600">
                      Browse Files
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isScanning) setIsCameraOpen(true);
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 shadow-xs transition hover:border-indigo-400 hover:bg-indigo-100"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Use Camera</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {/* Main Preview */}
                  <div
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    className={`relative flex max-h-[320px] min-h-[240px] items-center justify-center p-4 transition ${
                      isDragging ? "bg-indigo-50/80" : "bg-slate-100/80"
                    }`}
                  >
                    {activeItem && (
                      <img
                        src={activeItem.previewUrl}
                        alt={`Selected product packaging label ${
                          SIDE_LABELS[activeIndex] || `Side ${activeIndex + 1}`
                        }`}
                        className="max-h-[288px] w-auto rounded-lg object-contain shadow-sm"
                      />
                    )}

                    <span className="absolute left-3 top-3 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                      {SIDE_LABELS[activeIndex] || `Side ${activeIndex + 1}`} &bull;{" "}
                      {selectedItems.length}/{MAX_IMAGES}
                    </span>

                    {isScanning && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/65 px-6 text-center text-white backdrop-blur-[2px]">
                        <Loader2 className="h-9 w-9 animate-spin text-indigo-300" />
                        <p className="mt-3 text-base font-semibold">
                          Analyzing {selectedItems.length}{" "}
                          {selectedItems.length === 1 ? "image" : "images"}...
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-slate-200">
                          Extracting fields via Vision OCR, merging sides, retrieving Legal
                          Metrology rules, and running compliance checks.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Thumbnail Strip for Front / Back / Side */}
                  <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-200 bg-white px-4 py-3">
                    {selectedItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className={`group relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                          idx === activeIndex
                            ? "border-indigo-600 ring-1 ring-indigo-200"
                            : "border-slate-200 hover:border-slate-400"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          className="h-full w-full focus:outline-none"
                          title={SIDE_LABELS[idx] || `Side ${idx + 1}`}
                        >
                          <img
                            src={item.previewUrl}
                            alt={`Thumbnail ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItemAt(idx)}
                          disabled={isScanning}
                          aria-label={`Remove side ${idx + 1}`}
                          className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/75 text-white transition hover:bg-rose-600 disabled:opacity-50"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    {canAddMore && (
                      <>
                        <button
                          type="button"
                          onClick={() => inputRef.current?.click()}
                          disabled={isScanning}
                          className="flex h-16 w-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50/40 hover:text-indigo-600 disabled:opacity-50"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Add Side</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsCameraOpen(true)}
                          disabled={isScanning}
                          className="flex h-16 w-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed border-indigo-300 bg-indigo-50/40 text-[11px] font-semibold text-indigo-700 transition hover:border-indigo-500 hover:bg-indigo-50 disabled:opacity-50"
                        >
                          <Camera className="h-4 w-4" />
                          <span>Camera</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* Attached File Metadata Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <FileImage className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {activeItem?.file?.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatBytes(activeItem?.file?.size)} &bull;{" "}
                          {activeSampleId
                            ? "Demo Sample Label"
                            : `${selectedItems.length} of ${MAX_IMAGES} sides attached`}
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
                        onClick={clearAll}
                        disabled={isScanning}
                        className="inline-flex items-center gap-1 rounded-lg p-1.5 text-xs font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        aria-label="Clear all selected images"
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
                        extracts and merges 7 statutory fields across all uploaded sides.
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
                  disabled={selectedItems.length === 0 || isScanning}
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
                      <span>
                        Scan Item
                        {selectedItems.length > 1 ? ` (${selectedItems.length} sides)` : ""}
                      </span>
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

      {/* Live Webcam / Mobile Camera Modal */}
      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(capturedFile) => validateAndAppendFiles([capturedFile])}
      />
    </div>
  );
}