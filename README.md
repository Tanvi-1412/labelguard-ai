# 🛡️ LabelGuard AI

**Packaged Commodities Compliance Checker under Legal Metrology (Packaged Commodities) Rules, 2011** (`SIH26034`)

LabelGuard AI automates the inspection of Indian packaged product labels. Upload a photo of any product wrapper, box, or bottle, and the system extracts mandatory declarations using **Groq Vision**, retrieves relevant legal clauses from the **Legal Metrology Rules, 2011** via **Pinecone RAG**, and generates an instant compliance audit with exact rule citations and remediation steps.

---

## ✨ Key Features

- **AI Label Extraction (Vision OCR):** Automatically reads `product_name`, `mrp`, `net_quantity`, `mfg_or_import_date`, `manufacturer_address`, `country_of_origin`, and `consumer_care` from product label images.
- **RAG-Powered Legal Audit:** Retrieves the most relevant sections of the *Legal Metrology (Packaged Commodities) Rules, 2011* stored in Pinecone and audits extracted values against them using Groq LLM.
- **Split-Screen Compliance Report:** View the uploaded packaging photo alongside expandable **Violation** cards (with cited rules, explanations, and required fixes) and **Passed Checks**.
- **Persistent Audit History:** All scans, scores, and Cloudinary image URLs are stored in MongoDB for filtering, review, and historical tracking.
- **Legal Rulebook Reference:** Quick searchable reference of the core Legal Metrology rules indexed in the RAG pipeline.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React (Vite), Tailwind CSS v4, Lucide React |
| **Backend** | Node.js, Express.js, Multer |
| **Database** | MongoDB Atlas (Mongoose) |
| **Image Storage** | Cloudinary |
| **AI & Vision** | Groq SDK (`qwen/qwen3.8-27b` for vision extraction, `openai/gpt-oss-120b` for compliance reasoning) |
| **RAG Pipeline** | LangChain (`@langchain/community`, `@langchain/textsplitters`, `@langchain/pinecone`), Pinecone (`multilingual-e5-large`, 1024-dim index) |

---

## 🏗️ How It Works

```text
Product Label Image (JPG/PNG/WebP)
        │
        ▼
[ Multer + Cloudinary ] ──► Stores permanent image URL
        │
        ▼
[ Groq Vision (qwen/qwen3.8-27b) ] ──► Extracts structured JSON label fields
        │
        ▼
[ Pinecone RAG (multilingual-e5-large) ] ──► Retrieves relevant Legal Metrology Rules
        │
        ▼
[ Groq LLM (openai/gpt-oss-120b) ] ──► Audits data against rules & cites violations
        │
        ▼
[ MongoDB (ScanReport) ] ──► Saves report & returns JSON to React Dashboard
```

---

## 📁 Project Structure

```text
LabelGuard-AI/
├── Backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── cloudinary.js        # Cloudinary setup
│   │   ├── data/
│   │   │   └── legal-metrology-rules.pdf
│   │   ├── models/
│   │   │   └── ScanReport.js        # Mongoose schema for audit reports
│   │   ├── routes/
│   │   │   ├── scan.js              # POST /api/scan (Vision + RAG + Audit)
│   │   │   └── history.js           # GET /api/history & GET /api/scan/:id
│   │   ├── createIndex.js           # Creates Pinecone index
│   │   └── ingest.js                # Chunks & uploads PDF to Pinecone (in batches)
│   ├── server.js                    # Express entry point
│   ├── .env.example
│   └── package.json
├── Frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── KpiStrip.jsx
│   │   │   ├── ScannerUpload.jsx
│   │   │   ├── ComplianceReport.jsx
│   │   │   ├── AuditHistory.jsx
│   │   │   └── LegalRulebook.jsx
│   │   ├── services/
│   │   │   └── api.js               # API helper functions
│   │   ├── App.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── vite.config.js
│   └── package.json
└── README.md
```

---

## ⚙️ Local Setup

### 1. Clone the repository
```bash
git clone [https://github.com/](https://github.com/)<your-username>/LabelGuard-AI.git
cd LabelGuard-AI
```

### 2. Backend Setup
```bash
cd Backend
npm install
```

Create a `.env` file inside `Backend/` (refer to `.env.example`):
```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
GROQ_API_KEY=your_groq_api_key
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX_NAME=legal-metrology-rules
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

*(Optional — run once if setting up a fresh Pinecone index)*:
```bash
node src/createIndex.js
node src/ingest.js
```

Start the backend server:
```bash
npm run dev
```

### 3. Frontend Setup
Open a new terminal:
```bash
cd Frontend
npm install
```

Create a `.env` file inside `Frontend/` (refer to `.env.example`):
```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend dev server:
```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/scan` | Uploads a product label image (`labelImage` + `category`), runs Vision OCR + RAG audit, saves to Cloudinary & MongoDB, and returns the report. |
| `GET` | `/api/history` | Fetches all past compliance scan reports sorted newest first. |
| `GET` | `/api/scan/:id` | Fetches a single compliance scan report by MongoDB ID. |

---

## 🔒 Environment & Security Notes

- Never commit `.env` files—only `.env.example` placeholders are tracked in Git.
- Ensure your MongoDB Atlas cluster allows your IP address and uses proper database user credentials.

---

## 👥 Team

Developed as part of **Smart India Hackathon (SIH26034)** by **Team Origin**.
