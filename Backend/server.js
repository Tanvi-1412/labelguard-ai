import "dotenv/config";

import express from "express";
import cors from "cors";
import multer from "multer";
import connectDB from "./src/config/db.js";
import scanRoutes from "./src/routes/scan.js";
import historyRoutes from "./src/routes/history.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api", scanRoutes);
app.use("/api", historyRoutes);

// Health Check Route
app.get("/", (req, res) => {
  res.json({ message: "LabelGuard AI Backend is running!" });
});

// Upload & fallback error handler
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res
        .status(400)
        .json({ error: "Each image must be 15 MB or smaller." });
    }
    if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
      return res
        .status(400)
        .json({ error: "You can upload up to 3 label images per scan." });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
  next();
});

async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
