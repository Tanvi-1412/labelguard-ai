import express from "express";
import multer from "multer";
import Groq from "groq-sdk";
import { PineconeEmbeddings, PineconeStore } from "@langchain/pinecone";
import { Pinecone } from "@pinecone-database/pinecone";
import ScanReport from "../models/ScanReport.js";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// POST /api/scan
router.post("/scan", upload.single("labelImage"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image uploaded" });
    }

    const category = req.body.category || "Packaged Food";
    const base64Image = req.file.buffer.toString("base64");
    const dataUrl = `data:${req.file.mimetype};base64,${base64Image}`;

    // STEP 1: Extract label fields from the image using Groq Vision (qwen/qwen3.8-27b)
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
If a field is missing or unreadable, set it to null. Do not guess.`,
            },
            {
              type: "image_url",
              image_url: { url: dataUrl },
            },
          ],
        },
      ],
    });

    const extractedData = JSON.parse(
      extractionCompletion.choices[0].message.content
    );

    // STEP 2: Retrieve relevant Legal Metrology Rules from Pinecone
    const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
    const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME);

    const embeddings = new PineconeEmbeddings({
      model: "multilingual-e5-large",
    });

    const vectorStore = await PineconeStore.fromExistingIndex(embeddings, {
      pineconeIndex,
    });

    const queryText = `Mandatory declarations, net quantity units, MRP, consumer care, country of origin, and manufacturing date rules for ${category}`;
    const relevantDocs = await vectorStore.similaritySearch(queryText, 5);
    const rulesContext = relevantDocs.map((d) => d.pageContent).join("\n\n");

    // STEP 3: Compliance Audit using Groq (openai/gpt-oss-120b)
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

    const auditResult = JSON.parse(auditCompletion.choices[0].message.content);

    // STEP 4: Save the audit report to MongoDB
    const savedReport = await ScanReport.create({
      category,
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
