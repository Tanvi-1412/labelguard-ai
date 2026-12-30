/**
 * Centralized API service for LabelGuard AI.
 * Reads base URL from VITE_API_URL, falling back to http://localhost:5000/api.
 */

const RAW_BASE_URL =
  import.meta.env.VITE_API_URL?.trim() || "http://localhost:5000/api";

// Normalize trailing slash so endpoint concatenation stays consistent.
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

// const API_BASE_URL =
//   import.meta.env.VITE_API_URL || "http://localhost:5000/api";

/**
 * Custom error class carrying HTTP status and backend connectivity context.
 */
export class ApiError extends Error {
  constructor(message, { status = null, isNetworkError = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

/**
 * Internal fetch wrapper with JSON parsing and friendly error normalization.
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new ApiError(
      `Unable to reach the LabelGuard AI backend at ${API_BASE_URL}. Please ensure the Express server is running on port 5000.`,
      { isNetworkError: true }
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message =
      payload?.error ||
      payload?.message ||
      `Server responded with status ${response.status} (${response.statusText}).`;
    throw new ApiError(message, { status: response.status });
  }

  return payload;
}

/**
 * Uploads 1–3 product packaging images and a category to run OCR + RAG compliance audit.
 *
 * @param {File[] | File} files - Array of up to 3 product label image files (or a single File).
 * @param {string} category - Product category ("Packaged Food" | "Cosmetics" | "Electronics" | "General Retail").
 * @returns {Promise<object>} Saved ScanReport JSON document from MongoDB.
 */
export async function scanLabel(files, category = "Packaged Food") {
  const fileList = Array.isArray(files) ? files : [files];

  if (fileList.length === 0 || !fileList[0]) {
    throw new ApiError("Please select at least one label image to scan.", {
      status: 400,
    });
  }

  const formData = new FormData();
  fileList.slice(0, 3).forEach((file) => {
    formData.append("labelImage", file);
  });
  formData.append("category", category);

  return request("/scan", {
    method: "POST",
    body: formData,
  });
}

/**
 * Fetches all previously saved compliance scan reports sorted newest first.
 *
 * @returns {Promise<Array<object>>} Array of ScanReport documents.
 */
export async function fetchHistory() {
  const data = await request("/history", {
    method: "GET",
  });
  return Array.isArray(data) ? data : [];
}

/**
 * Fetches a single ScanReport by MongoDB document ID.
 *
 * @param {string} id - ScanReport `_id`.
 * @returns {Promise<object>} Single ScanReport document.
 */
export async function fetchReportById(id) {
  if (!id) {
    throw new ApiError("A valid report ID is required.", { status: 400 });
  }
  return request(`/scan/${encodeURIComponent(id)}`, {
    method: "GET",
  });
}
