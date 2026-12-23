import express from "express";
import ScanReport from "../models/ScanReport.js";

const router = express.Router();

// GET /api/history — Fetch all past scans (newest first)
router.get("/history", async (req, res) => {
  try {
    const reports = await ScanReport.find().sort({ createdAt: -1 });
    res.status(200).json(reports);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch scan history" });
  }
});

// GET /api/scan/:id — Fetch a single scan report by ID
router.get("/scan/:id", async (req, res) => {
  try {
    const report = await ScanReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ error: "Scan report not found" });
    }
    res.status(200).json(report);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch scan report" });
  }
});

export default router;
