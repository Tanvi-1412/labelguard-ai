import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";

 export default async function connectDB(){
    
 await mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("Connected to MongoDB");
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
  });

}


