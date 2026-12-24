import { useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  Scale,
  Search,
  ShieldAlert,
} from "lucide-react";

const RULEBOOK_SECTIONS = [
  {
    id: "rule-6-1",
    code: "Rule 6(1)(a–f)",
    group: "Mandatory Declarations",
    title: "Mandatory Declarations on Every Pre-Packaged Commodity",
    amendment: "LM (PC) Rules, 2011 • Principal Rules",
    summary:
      "Every retail package must bear definite, plain, and conspicuous declarations including the name and address of the manufacturer/packer/importer, common or generic product name, net quantity, month and year of manufacture/packing/import, retail sale price (MRP), and country of origin (for imported goods).",
    checks: [
      "Complete postal address of manufacturer, packer, or importer with PIN code",
      "Common or generic name of the commodity (multi-piece counts if applicable)",
      "Month & Year of manufacture, packing, or import (e.g., 10/2026 or Oct 2026)",
      "Country of Origin clearly stated for all imported commodities",
    ],
    commonViolation:
      "Incomplete street/PIN address, missing manufacturing date, or omitting Country of Origin on imported goods.",
    penalty: "Section 36(1) — Fine up to ₹25,000 (1st offence); up to ₹50,000 (2nd offence).",
  },
  {
    id: "rule-6-1-e",
    code: "Rule 6(1)(e) & Rule 2(m)",
    group: "Mandatory Declarations",
    title: "Retail Sale Price (MRP) Format",
    amendment: "LM (PC) Rules, 2011 • Amended via G.S.R. 429(E)",
    summary:
      "Retail Sale Price must be declared as the Maximum Retail Price (MRP) inclusive of all taxes, expressed in Indian Rupees (₹ or Rs.) rounded cleanly with standard inclusive wording.",
    checks: [
      "Must contain prefix 'MRP' alongside ₹ or Rs. symbol",
      "Must explicitly state '(inclusive of all taxes)' or '(incl. of all taxes)'",
      "No ambiguous price ranges or stickers obscuring original MRP declarations",
    ],
    commonViolation:
      "Printing 'Rs. 245' or '₹1,295' without the mandatory 'inclusive of all taxes' phrase.",
    penalty: "Section 36(1) — Compoundable fine for defective MRP declaration.",
  },
  {
    id: "rule-6-2",
    code: "Rule 6(2)",
    group: "Mandatory Declarations",
    title: "Consumer Care Contact Details",
    amendment: "LM (PC) Rules, 2011 • G.S.R. 629(E), 2017",
    summary:
      "Packages must declare the name, address, telephone number, and e-mail address of the person or office that can be contacted in case of consumer complaints.",
    checks: [
      "Designated officer/office name and postal address",
      "Active telephone or toll-free helpline number",
      "Valid e-mail address for grievance redressal",
    ],
    commonViolation:
      "Providing only a toll-free phone number while omitting the mandatory e-mail address or postal contact.",
    penalty: "Rule 32(2) — Compoundable notice for incomplete consumer care details.",
  },
  {
    id: "rule-6-11",
    code: "Rule 6(11)",
    group: "Mandatory Declarations",
    title: "Unit Sale Price (USP) Requirement",
    amendment: "Amendment Rules, 2022 • G.S.R. 429(E)",
    summary:
      "Pre-packaged commodities must declare the unit sale price (e.g., ₹ per gram, per kg, per millilitre, per litre, or per unit) rounded to two decimal places alongside the MRP to enable transparent price comparison.",
    checks: [
      "Per kg / per 100 g / per L / per ml depending on package size",
      "Rounded off to nearest two decimal places",
      "Exempt when USP equals MRP (e.g., exact 1 kg or 1 L pack)",
    ],
    commonViolation:
      "500 g or 200 ml packs displaying MRP without printing the corresponding per kg / per litre Unit Sale Price.",
    penalty: "Section 36(1) — Non-compliance notice under Amended Rules 2022.",
  },
  {
    id: "rule-11",
    code: "Rule 11 & Rule 13",
    group: "Net Quantity & Units",
    title: "Standard SI Units & Declaration of Net Quantity",
    amendment: "LM (PC) Rules, 2011 • Standard Units Mandate",
    summary:
      "Net quantity must be declared strictly in standard International System (SI) metric units without adding qualifying words like 'approximate', 'when packed', or non-standard abbreviations such as 'gms', 'Gms', 'ltrs', or 'ML'.",
    checks: [
      "Use 'g' or 'kg' for weight (never 'gms', 'gm', or 'kgs')",
      "Use 'ml' or 'L' (or 'l') for volume (never 'ML' or 'ltrs')",
      "Include a clear space between numeral and unit (e.g., '500 g', not '500gms')",
      "No deceptive qualifiers such as 'approx.' or 'about'",
    ],
    commonViolation:
      "Printing '500 gms', '500g' (missing space), '30 ML', or '1 kg approx.'.",
    penalty: "Section 36(1) & Rule 11 — Mandatory relabeling and compounding penalty.",
  },
  {
    id: "schedule-ii",
    code: "Rule 7 & Schedule II",
    group: "Display & Penalties",
    title: "Minimum Height & Readability of Numerals on PDP",
    amendment: "LM (PC) Rules, 2011 • Second Schedule (Table II)",
    summary:
      "Specifies the minimum height of numerals and letters for mandatory declarations (Net Quantity, MRP) relative to the Principal Display Panel (PDP) area so consumers can read statutory info easily.",
    checks: [
      "PDP area ≤ 50 cm² → minimum numeral height 1.0 mm (weight/volume ≤ 200 g/ml)",
      "PDP area 50–100 cm² → minimum height 2.0 mm",
      "PDP area 100–500 cm² → minimum height 4.0 mm",
      "PDP area > 500 cm² → minimum height 6.0 mm (2,500 cm²+ requires 6 mm+)",
    ],
    commonViolation:
      "Printing MRP or Net Quantity in micro-font below minimum PDP threshold or in low-contrast ink.",
    penalty: "Section 36(1) — Notice for non-conspicuous statutory printing.",
  },
  {
    id: "rule-18",
    code: "Rule 6(10) & Rule 18",
    group: "Display & Penalties",
    title: "E-Commerce & Digital Marketplace Compliance",
    amendment: "G.S.R. 629(E), 2017 • E-Commerce Mandate",
    summary:
      "E-commerce entities must display all mandatory Rule 6 declarations (except month/year of manufacture where applicable) on the digital product listing page in a legible format alongside physical package labels.",
    checks: [
      "Physical label declarations must match online listing disclosures",
      "Country of Origin must appear prominently on digital listings",
      "No sale of pre-packaged commodities missing mandatory Rule 6 declarations",
    ],
    commonViolation:
      "Marketplace product photo or listing omitting Country of Origin or complete manufacturer details.",
    penalty: "Section 36(1) — Notice applicable to seller and marketplace entity.",
  },
];

const EXEMPTIONS = [
  {
    title: "Net Weight < 10 g or 10 ml",
    detail:
      "Exempt from Rule 6 declarations under Rule 26(a), except food, tobacco, and cosmetics products where specific disclosures still apply.",
  },
  {
    title: "Bulk Packs (> 25 kg / 25 L)",
    detail:
      "Exempt under Rule 3(a) for wholesale/industrial quantities, except cement and fertilizer sold in 50 kg bags.",
  },
  {
    title: "Fast-Food & Restaurant Packs",
    detail:
      "Items packed by a restaurant or hotel for immediate consumption are exempt under Rule 26(b).",
  },
  {
    title: "Scheduled Drug Formulations",
    detail:
      "Medicines governed by DPCO 2013 under the Ministry of Chemicals & Fertilizers are exempt under Rule 26(c).",
  },
];

const RULE_GROUPS = [
  "All Rules",
  "Mandatory Declarations",
  "Net Quantity & Units",
  "Display & Penalties",
];

/**
 * Legal Metrology (Packaged Commodities) Rules, 2011 RAG Reference Explorer.
 * Highlights the core statutory sections indexed in Pinecone (Rule 6, Rule 11, Schedule II).
 */
export default function LegalRulebook({ searchQuery = "", onSearchChange }) {
  const [selectedGroup, setSelectedGroup] = useState("All Rules");

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return RULEBOOK_SECTIONS.filter((rule) => {
      if (selectedGroup !== "All Rules" && rule.group !== selectedGroup) {
        return false;
      }

      if (!q) return true;

      const haystack = [
        rule.code,
        rule.title,
        rule.group,
        rule.amendment,
        rule.summary,
        rule.commonViolation,
        rule.penalty,
        ...rule.checks,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [searchQuery, selectedGroup]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Legal Metrology Rulebook (RAG Explorer)
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <Database className="h-3 w-3" aria-hidden="true" />
                Indexed in Pinecone
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-500">
              Statutory rules from the{" "}
              <strong className="font-semibold text-slate-700">
                Legal Metrology (Packaged Commodities) Rules, 2011
              </strong>{" "}
              embedded using <code className="font-mono text-xs">multilingual-e5-large</code> and
              retrieved during every compliance scan.
            </p>
          </div>
        </div>

        {/* Search & Group Filter Bar */}
        <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Search Rule 6, Rule 11, Schedule II, MRP, gms..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {RULE_GROUPS.map((group) => {
              const active = selectedGroup === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedGroup(group)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Layout: Rule Cards + Exemptions Sidebar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Rule Cards Column */}
        <div className="space-y-4 lg:col-span-8">
          {filteredRules.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
              <BookOpen className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                No matching rules found for &ldquo;{searchQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  onSearchChange?.("");
                  setSelectedGroup("All Rules");
                }}
                className="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Clear rule filter
              </button>
            </div>
          ) : (
            filteredRules.map((rule) => (
              <article
                key={rule.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-700">
                        <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                        {rule.code}
                      </span>
                      <span className="text-xs font-medium text-slate-400">
                        {rule.amendment}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-bold text-slate-900">
                      {rule.title}
                    </h2>
                  </div>

                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Indexed
                  </span>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  {rule.summary}
                </p>

                <ul className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs text-slate-700">
                  {rule.checks.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-rose-100 bg-rose-50/60 px-3.5 py-2.5 text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-rose-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Common Violation Trigger
                    </p>
                    <p className="mt-1 leading-relaxed text-rose-900/80">
                      {rule.commonViolation}
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
                      Statutory Penalty Reference
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-600">
                      {rule.penalty}
                    </p>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Category Exemptions & RAG Pipeline Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              Category Exemptions (Rule 3 &amp; Rule 26)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Key exclusions recognized during compliance reviews.
            </p>

            <div className="mt-4 divide-y divide-slate-100">
              {EXEMPTIONS.map((item) => (
                <div key={item.title} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-xs font-bold text-slate-800">{item.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-800">
              RAG Vector Index Specs
            </h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-indigo-700/80">Source PDF</dt>
                <dd className="font-mono font-semibold text-indigo-950">
                  legal-metrology-rules.pdf
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-indigo-700/80">Chunking</dt>
                <dd className="font-mono font-semibold text-indigo-950">
                  500 chars / 100 overlap
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-indigo-700/80">Embeddings</dt>
                <dd className="font-mono font-semibold text-indigo-950">
                  multilingual-e5-large
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-indigo-700/80">Vector Dimension</dt>
                <dd className="font-mono font-semibold text-indigo-950">
                  1024 (cosine)
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-indigo-700/80">Top-K Retrieval</dt>
                <dd className="font-mono font-semibold text-indigo-950">
                  k = 5 chunks / scan
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
