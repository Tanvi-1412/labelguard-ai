import express from "express";
import multer from "multer";
import Groq from "groq-sdk";
import { PineconeEmbeddings, PineconeStore } from "@langchain/pinecone";
import { Pinecone } from "@pinecone-database/pinecone";
import ScanReport from "../models/ScanReport.js";
import { uploadImageBuffer } from "../config/cloudinary.js";

const router = express.Router();

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_FILES = 3;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES,
  },
});

const LABEL_FIELDS = [
  "product_name",
  "mrp",
  "net_quantity",
  "mfg_or_import_date",
  "manufacturer_address",
  "country_of_origin",
  "consumer_care",
];

let groqClient = null;
let vectorStorePromise = null;

/**
 * Lazily initializes the Groq SDK client so ESM import order never causes
 * missing credentials before dotenv loads.
 */
function getGroqClient() {
  if (groqClient) return groqClient;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GROQ_API_KEY in environment.");
  }

  groqClient = new Groq({ apiKey });
  return groqClient;
}

/**
 * Lazily initializes and caches the Pinecone vector store connection.
 */
function getVectorStore() {
  if (vectorStorePromise) return vectorStorePromise;

  const apiKey = process.env.PINECONE_API_KEY;
  const indexName = process.env.PINECONE_INDEX_NAME || process.env.PINECONE_INDEX;

  if (!apiKey || !indexName) {
    throw new Error(
      "Missing Pinecone configuration in environment (PINECONE_API_KEY, PINECONE_INDEX_NAME)."
    );
  }

  vectorStorePromise = (async () => {
    const pinecone = new Pinecone({ apiKey });
    const pineconeIndex = pinecone.Index(indexName);
    const embeddings = new PineconeEmbeddings({
      model: "multilingual-e5-large",
    });

    return PineconeStore.fromExistingIndex(embeddings, {
      pineconeIndex,
    });
  })().catch((err) => {
    vectorStorePromise = null;
    throw err;
  });

  return vectorStorePromise;
}

/**
 * Parses JSON returned by an LLM, tolerating optional markdown code fences.
 */
function parseJsonSafely(rawText) {
  if (!rawText || typeof rawText !== "string") {
    throw new Error("AI model returned an empty response.");
  }

  const trimmed = rawText.trim();
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  return JSON.parse(withoutFences);
}

/**
 * Normalizes LLM audit output so it always satisfies the ScanReport Mongoose schema.
 */
function normalizeAuditResult(raw) {
  const violations = Array.isArray(raw?.violations)
    ? raw.violations
        .filter((v) => v && typeof v === "object")
        .map((v) => ({
          field: String(v.field || "statutory_field").trim(),
          extracted_value:
            v.extracted_value === null || v.extracted_value === undefined
              ? null
              : String(v.extracted_value).trim() || null,
          rule_cited: String(
            v.rule_cited || "Legal Metrology (Packaged Commodities) Rules, 2011"
          ).trim(),
          explanation: String(
            v.explanation || "Declaration does not satisfy mandatory requirements."
          ).trim(),
          required_action: String(
            v.required_action || "Update the packaging label to comply with LM (PC) Rules, 2011."
          ).trim(),
        }))
    : [];

  const passed_checks = Array.isArray(raw?.passed_checks)
    ? raw.passed_checks
        .filter((p) => p && typeof p === "object")
        .map((p) => ({
          field: String(p.field || "statutory_field").trim(),
          extracted_value:
            p.extracted_value === null || p.extracted_value === undefined
              ? null
              : String(p.extracted_value).trim() || null,
          rule_cited: String(
            p.rule_cited || "Legal Metrology (Packaged Commodities) Rules, 2011"
          ).trim(),
        }))
    : [];

  const rawStatus = String(raw?.overall_status || "").trim().toUpperCase();
  const overall_status =
    rawStatus === "COMPLIANT" && violations.length === 0
      ? "COMPLIANT"
      : "NON-COMPLIANT";

  const parsedScore = Number(raw?.score_percent);
  const totalChecks = violations.length + passed_checks.length;
  const fallbackScore =
    totalChecks > 0 ? Math.round((passed_checks.length / totalChecks) * 100) : 0;
  const score_percent = Number.isFinite(parsedScore)
    ? Math.max(0, Math.min(100, Math.round(parsedScore)))
    : fallbackScore;

  return {
    overall_status,
    score_percent,
    violations,
    passed_checks,
  };
}

// POST /api/scan (supports 1 to 3 images: front, back, side)
router.post("/scan", upload.array("labelImage", MAX_FILES), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No image uploaded" });
    }

    // Validate all uploaded file types before calling external APIs
    for (const file of req.files) {
      if (!ALLOWED_TYPES.includes(file.mimetype)) {
        return res.status(400).json({
          error: `Unsupported image type: ${file.mimetype}. Please upload JPG, PNG, or WebP.`,
        });
      }
    }

    const category = req.body.category || "Packaged Food";
    const groq = getGroqClient();

    // STEP 1: Extract label fields from EACH image in parallel using Groq Vision
    const perImageExtracted = await Promise.all(
      req.files.map(async (file) => {
        const base64Image = file.buffer.toString("base64");
        const dataUrl = `data:${file.mimetype};base64,${base64Image}`;

        const extractionCompletion = await groq.chat.completions.create({
          model: "qwen/qwen3.8-27b",
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `You are an OCR extraction engine for Indian packaged commodities.
Extract the following fields from this product label image and return ONLY valid JSON:
{
  "product_name": string | null,
  "mrp": string | null,
  "net_quantity": string | null,
  "mfg_or_import_date": string | null,
  "manufacturer_address": string | null,
  "country_of_origin": string | null,
  "consumer_care": string | null
}
If a field is missing, not visible on this side of the packet, or unreadable, set it to null. Do not guess.`,
                },
                {
                  type: "image_url",
                  image_url: { url: dataUrl },
                },
              ],
            },
          ],
        });

        return parseJsonSafely(
          extractionCompletion.choices[0]?.message?.content || "{}"
        );
      })
    );

    // STEP 2: Merge extracted JSON from all sides (keeps the fullest non-empty value)
    const extractedData = {};
    for (const field of LABEL_FIELDS) {
      let bestValue = null;

      for (const sideData of perImageExtracted) {
        const raw = sideData?.[field];
        if (raw === null || raw === undefined) continue;

        const value = String(raw).trim();
        if (
          !value ||
          value.toLowerCase() === "null" ||
          value.toLowerCase() === "n/a"
        ) {
          continue;
        }

        if (bestValue === null || value.length > bestValue.length) {
          bestValue = value;
        }
      }

      extractedData[field] = bestValue;
    }

    // STEP 3: Retrieve relevant Legal Metrology Rules from Pinecone
    const vectorStore = await getVectorStore();
    const queryText = `Mandatory declarations, net quantity units, MRP, consumer care, country of origin, and manufacturing date rules for ${category}`;
    const relevantDocs = await vectorStore.similaritySearch(queryText, 5);
    const rulesContext = relevantDocs.map((d) => d.pageContent).join("\n\n");

    // STEP 4: Compliance Audit using Groq (openai/gpt-oss-120b)
    const auditCompletion = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a Legal Metrology Compliance Officer in India. Always return strictly valid JSON.",
        },
        {
          role: "user",
          content: `Compare the EXTRACTED LABEL DATA against the OFFICIAL RULES below.
Check specifically for missing fields, non-standard units (e.g., "gms" instead of "g"), incomplete consumer care (missing email, phone, or address), and MRP format ("inclusive of all taxes").

OFFICIAL RULES:
${rulesContext}

EXTRACTED LABEL DATA:
${JSON.stringify(extractedData, null, 2)}

Return ONLY valid JSON matching this schema:
{
  "overall_status": "COMPLIANT" | "NON-COMPLIANT",
  "score_percent": number,
  "violations": [
    {
      "field": string,
      "extracted_value": string | null,
      "rule_cited": string,
      "explanation": string,
      "required_action": string
    }
  ],
  "passed_checks": [
    {
      "field": string,
      "extracted_value": string,
      "rule_cited": string
    }
  ]
}`,
        },
      ],
    });

    const parsedAudit = parseJsonSafely(
      auditCompletion.choices[0]?.message?.content
    );
    const auditResult = normalizeAuditResult(parsedAudit);

    // STEP 5: Upload all packaging label images to Cloudinary in parallel
    const uploadedImages = await Promise.all(
      req.files.map((file) => uploadImageBuffer(file.buffer))
    );

    const imageUrls = uploadedImages.map((img) => img.imageUrl);
    const imagePublicIds = uploadedImages.map((img) => img.imagePublicId);

    // STEP 6: Save the audit report (including Cloudinary image URLs) to MongoDB
    const savedReport = await ScanReport.create({
      category,
      imageUrl: imageUrls[0], // primary thumbnail for Audit History & legacy UI
      imagePublicId: imagePublicIds[0],
      imageUrls,
      imagePublicIds,
      extractedData,
      ...auditResult,
    });

    res.status(200).json(savedReport);
  } catch (error) {
    console.error("Scan error:", error);
    res.status(500).json({ error: error.message || "Failed to scan label" });
  }
});

export default router;
