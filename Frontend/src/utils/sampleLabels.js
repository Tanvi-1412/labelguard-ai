/**
 * Generates crisp, realistic Indian packaged commodity label PNG images
 * on an offscreen HTML5 Canvas so the "Try a Sample" buttons produce real
 * File objects that Groq Vision OCR can read accurately via POST /api/scan.
 */

export const SAMPLE_LABELS = [
  {
    id: "masala-oats",
    label: "Bharat Masala Oats",
    subtitle: "Non-Compliant • Packaged Food",
    category: "Packaged Food",
    badge: "Sample Violation",
    badgeTone: "rose",
    filename: "bharat_masala_oats_label.png",
    brandColor: "#1e3a8a",
    accentColor: "#d97706",
    bgColor: "#f7f3e8",
    brand: "BHARAT FOODS",
    productName: "Bharat Masala Oats",
    variant: "Classic Desi Spice Flavour • Ready in 3 Minutes",
    fields: [
      { label: "NET WEIGHT", value: "500 gms", highlight: "warn" },
      { label: "MRP", value: "Rs. 245.00" },
      { label: "MFG DATE", value: "10/2026" },
      { label: "BEST BEFORE", value: "9 months from manufacture" },
      { label: "BATCH NO", value: "BF-2610-44" },
    ],
    manufacturer: [
      "Manufactured & Packed by:",
      "Bharat Foods Pvt. Ltd.",
      "Plot 18, Chakan Industrial Area, Pune, Maharashtra - 410501",
    ],
    consumerCare: [
      "CUSTOMER CARE:",
      "Toll-Free: 1800-103-4567",
      "(Write to us at above address)",
    ],
    origin: null, // Deliberately omitted to test missing declaration detection
    vegMark: true,
    barcode: "8901491100427",
  },
  {
    id: "chakki-atta",
    label: "Aashirvaad Chakki Atta",
    subtitle: "Compliant • Packaged Food",
    category: "Packaged Food",
    badge: "Sample Compliant",
    badgeTone: "emerald",
    filename: "aashirvaad_chakki_atta_5kg.png",
    brandColor: "#7c2d12",
    accentColor: "#15803d",
    bgColor: "#fffbeb",
    brand: "AASHIRVAAD",
    productName: "Aashirvaad Shudh Chakki Atta",
    variant: "100% Whole Wheat Flour • Zero Maida",
    fields: [
      { label: "NET QUANTITY", value: "5 kg" },
      { label: "MRP", value: "₹295.00 (inclusive of all taxes)" },
      { label: "DATE OF MFG", value: "11/2026" },
      { label: "USE BY", value: "02/2027" },
      { label: "UNIT SALE PRICE", value: "₹59.00 per kg" },
    ],
    manufacturer: [
      "Manufactured & Marketed by:",
      "ITC Limited, Foods Division",
      "Virginia House, 37 J.L. Nehru Road, Kolkata, West Bengal - 700071",
    ],
    consumerCare: [
      "CONSUMER CARE CELL:",
      "Manager, ITC Ltd., P.O. Box 592, Bengaluru - 560005",
      "Toll-Free: 1800-425-4444 | Email: itccares@itc.in",
    ],
    origin: "Country of Origin: India",
    vegMark: true,
    barcode: "8901725121136",
  },
  {
    id: "rose-serum",
    label: "Kama Rose Serum",
    subtitle: "Non-Compliant • Cosmetics",
    category: "Cosmetics",
    badge: "Sample Violation",
    badgeTone: "amber",
    filename: "kama_rose_serum_30ml.png",
    brandColor: "#881337",
    accentColor: "#be123c",
    bgColor: "#fff1f2",
    brand: "KAMA BOTANICALS",
    productName: "Kama Botanicals Rose Serum",
    variant: "Radiance Facial Essence • With Damask Rose",
    fields: [
      { label: "VOLUME", value: "30 ML" },
      { label: "MRP", value: "₹1,295" },
      { label: "MFD", value: "09/2026" },
      { label: "BATCH", value: "KB-RS-092" },
    ],
    manufacturer: [
      "Marketed by: Kama Retail",
      "Okhla Phase III, New Delhi",
    ],
    consumerCare: [
      "CUSTOMER SUPPORT:",
      "Phone: +91-11-4100-9900",
    ],
    origin: null,
    vegMark: false,
    barcode: "8906014830219",
  },
];

/**
 * Helper to draw rounded rectangle paths cleanly across browsers.
 */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Wraps long text lines to fit within maxWidth on a canvas context.
 */
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cursorY = y;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = words[i];
      cursorY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

/**
 * Renders a sample label spec into a PNG File object and preview data URL.
 *
 * @param {object} sample - Entry from SAMPLE_LABELS.
 * @returns {Promise<{ file: File, previewUrl: string }>}
 */
export async function generateSampleLabelFile(sample) {
  const width = 900;
  const height = 1120;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Outer studio background
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(0, 0, width, height);

  // Subtle pouch drop shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
  roundRect(ctx, 84, 54, 748, 1024, 28);
  ctx.fill();

  // Main packaging pouch body
  ctx.fillStyle = sample.bgColor;
  roundRect(ctx, 76, 40, 748, 1024, 26);
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top seal band
  ctx.fillStyle = sample.brandColor;
  roundRect(ctx, 76, 40, 748, 150, 26);
  ctx.fill();
  ctx.fillRect(76, 130, 748, 60);

  // Brand name inside header
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "700 22px Inter, Arial, sans-serif";
  ctx.fillText(sample.brand, width / 2, 100);
  ctx.font = "800 42px Inter, Arial, sans-serif";
  ctx.fillText(sample.productName, width / 2, 150);

  // Variant subtitle bar
  ctx.fillStyle = sample.accentColor;
  ctx.fillRect(76, 190, 748, 46);
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 20px Inter, Arial, sans-serif";
  ctx.fillText(sample.variant, width / 2, 220);

  // Statutory declarations card
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, 118, 272, 664, 315, 16);
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Card header label
  ctx.fillStyle = "#475569";
  ctx.font = "700 18px Inter, Arial, sans-serif";
  ctx.fillText("PRINCIPAL DISPLAY PANEL — STATUTORY DECLARATIONS", 148, 312);

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(148, 326);
  ctx.lineTo(752, 326);
  ctx.stroke();

  let rowY = 368;
  sample.fields.forEach((field) => {
    ctx.fillStyle = "#475569";
    ctx.font = "700 20px Inter, Arial, sans-serif";
    ctx.fillText(`${field.label}:`, 148, rowY);

    ctx.fillStyle = "#0f172a";
    ctx.font = "700 26px Inter, Arial, sans-serif";
    ctx.fillText(field.value, 355, rowY);
    rowY += 46;
  });

  // FSSAI Vegetarian green mark (if applicable)
  if (sample.vegMark) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(710, 286, 42, 42);
    ctx.strokeStyle = "#15803d";
    ctx.lineWidth = 3;
    ctx.strokeRect(710, 286, 42, 42);
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.arc(731, 307, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Manufacturer details box
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, 118, 616, 664, 150, 16);
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.stroke();

  let mfgY = 656;
  sample.manufacturer.forEach((line, idx) => {
    ctx.fillStyle = idx === 0 ? "#475569" : "#0f172a";
    ctx.font =
      idx === 0
        ? "700 18px Inter, Arial, sans-serif"
        : idx === 1
          ? "700 24px Inter, Arial, sans-serif"
          : "500 20px Inter, Arial, sans-serif";
    mfgY = wrapText(ctx, line, 148, mfgY, 600, 28) + 4;
  });

  // Country of origin strip (if present)
  let careTop = 794;
  if (sample.origin) {
    ctx.fillStyle = "#f1f5f9";
    roundRect(ctx, 118, 788, 664, 52, 12);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "700 22px Inter, Arial, sans-serif";
    ctx.fillText(sample.origin, 148, 822);
    careTop = 860;
  }

  // Consumer care band
  ctx.fillStyle = sample.brandColor;
  roundRect(ctx, 118, careTop, 664, 112, 14);
  ctx.fill();

  let careY = careTop + 34;
  sample.consumerCare.forEach((line, idx) => {
    ctx.fillStyle = idx === 0 ? "#cbd5e1" : "#ffffff";
    ctx.font =
      idx === 0
        ? "700 17px Inter, Arial, sans-serif"
        : "600 20px Inter, Arial, sans-serif";
    careY = wrapText(ctx, line, 148, careY, 600, 26) + 4;
  });

  // Barcode footer strip
  const barY = 992;
  ctx.fillStyle = "#0f172a";
  let bx = 330;
  for (let i = 0; i < 42; i += 1) {
    const bw = (i * 7 + sample.barcode.charCodeAt(i % sample.barcode.length)) % 3 === 0 ? 5 : 2;
    ctx.fillRect(bx, barY, bw, 40);
    bx += bw + (i % 2 === 0 ? 3 : 2);
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#334155";
  ctx.font = "600 16px JetBrains Mono, monospace";
  ctx.fillText(sample.barcode, width / 2, barY + 58);

  const previewUrl = canvas.toDataURL("image/png");
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  const file = new File([blob], sample.filename, { type: "image/png" });

  return { file, previewUrl };
}
