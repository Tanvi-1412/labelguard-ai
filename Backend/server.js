import dotenv from "dotenv";
dotenv.config();


import express from "express";
import cors from "cors";
import connectDB from "./src/config/db.js";

const app = express();


// Middleware
app.use(cors());
app.use(express.json());


//database connection function calling
connectDB();


// Test Route
app.get("/", (req, res) => {
  res.json({ message: "LabelGuard AI Backend is running!" });
});

app.listen(process.env.PORT, () => {
      console.log(`Server running on http://localhost:${process.env.PORT}`);
    });
