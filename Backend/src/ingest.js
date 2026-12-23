import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { PineconeEmbeddings, PineconeStore } from "@langchain/pinecone";
import { Pinecone } from "@pinecone-database/pinecone";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function ingest() {
  try {
    const pdfPath = path.resolve(__dirname, "../src/data/legal-metrology-rules.pdf");
    console.log("Loading PDF from:", pdfPath);

    // 1. Load the PDF
    const loader = new PDFLoader(pdfPath);
    const docs = await loader.load();
    console.log(`Loaded ${docs.length} pages.`);

    // 2. Split into chunks
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 500,
      chunkOverlap: 100,
    });
    const splitDocs = await splitter.splitDocuments(docs);
    console.log(`Split into ${splitDocs.length} chunks.`);

    // 3. Connect to Pinecone & embed
    const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
    const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME);

    const embeddings = new PineconeEmbeddings({
      model: "multilingual-e5-large",
    });

    const vectorStore = new PineconeStore(embeddings, {
      pineconeIndex,
    });

    // 4. Upload in batches (under the 96-input limit)
    const BATCH_SIZE = 50;
    for (let i = 0; i < splitDocs.length; i += BATCH_SIZE) {
      const batch = splitDocs.slice(i, i + BATCH_SIZE);
      await vectorStore.addDocuments(batch);
      console.log(
        `Uploaded batch ${Math.floor(i / BATCH_SIZE) + 1} (${Math.min(i + BATCH_SIZE, splitDocs.length)}/${splitDocs.length} chunks)`
      );
    }

    console.log("Successfully ingested all PDF chunks into Pinecone!");
  } catch (error) {
    console.error("Ingestion error:", error.message);
  }
}

ingest();
