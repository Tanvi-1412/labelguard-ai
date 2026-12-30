import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, RefreshCw, X } from "lucide-react";

export default function CameraModal({ isOpen, onClose, onCapture }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState("environment"); // "environment" (rear) | "user" (front)
  const [error, setError] = useState("");
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    async function startCamera() {
      setError("");
      setIsReady(false);

      // Stop any previous stream before switching cameras
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "Camera API is unavailable in this browser. Make sure you are on HTTPS or localhost."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setIsReady(true);
        }
      } catch (err) {
        if (err.name === "NotAllowedError") {
          setError(
            "Camera permission was denied. Please allow camera access in your browser settings."
          );
        } else if (err.name === "NotFoundError") {
          setError("No camera was found on this device.");
        } else {
          setError("Could not start the camera. Try switching cameras or uploading a file.");
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen, facingMode]);

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !isReady) return;

    // Match canvas dimensions to actual camera resolution for sharp OCR text
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera-label-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        onCapture(file);
        onClose();
      },
      "image/jpeg",
      0.92 // High quality so small MRP/net-qty text stays crisp for Groq Vision
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Capture product label"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Capture Packaging Label
            </h3>
            <p className="text-xs text-slate-500">
              Hold the packet steady so MRP, Net Qty &amp; consumer care text are sharp
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close camera"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Video Preview */}
        <div className="relative flex min-h-[280px] items-center justify-center bg-slate-950">
          {error ? (
            <div className="flex max-w-sm flex-col items-center gap-2 p-6 text-center text-white">
              <AlertCircle className="h-8 w-8 text-rose-400" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="max-h-[380px] w-full object-contain"
              />
              {/* Alignment Guide Box */}
              <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-dashed border-white/50" />
            </>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) =>
                prev === "environment" ? "user" : "environment"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Flip Camera</span>
          </button>

          <button
            type="button"
            onClick={handleCapture}
            disabled={!isReady || Boolean(error)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:bg-slate-300"
          >
            <Camera className="h-4 w-4" />
            <span>Capture Photo</span>
          </button>
        </div>
      </div>
    </div>
  );
}