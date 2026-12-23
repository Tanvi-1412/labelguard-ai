import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { Pinecone } from "@pinecone-database/pinecone";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY});
const indexName = process.env.PINECONE_INDEX_NAME;

async function createIndex() {
  try {
    const existing = await pinecone.listIndexes();
    const exists = existing.indexes?.some((idx) => idx.name === indexName);

    if (exists) {
      console.log(`Index "${indexName}" already exists.`);
      return;
    }

    await pinecone.createIndex({
      name: indexName,
      dimension: 1024,
      metric: "cosine",
      spec: {
        serverless: {
          cloud: "aws",
          region: "us-east-1",
        },
      },
    });

    console.log(`Created Pinecone index: "${indexName}"`);
  } catch (error) {
    console.error("Error creating index:", error.message);
  }
}

createIndex();
