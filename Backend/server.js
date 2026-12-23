import dotenv from "dotenv";
dotenv.config();


import express from "express";
import cors from "cors";
import connectDB from "./src/config/db.js";
import scanRoutes from "./src/routes/scan.js";
import historyRoutes from "./src/routes/history.js";

const app = express();


// Middleware
app.use(cors());
app.use(express.json());

app.use("/api", scanRoutes);
app.use("/api", historyRoutes);



//database connection function calling
connectDB();


// Test Route
app.get("/", (req, res) => {
  res.json({ message: "LabelGuard AI Backend is running!" });
});

app.listen(process.env.PORT, () => {
      console.log(`Server running on http://localhost:${process.env.PORT}`);
    });
