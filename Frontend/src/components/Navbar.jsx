import {
  BookOpen,
  History,
  Landmark,
  ScanLine,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

const NAV_TABS = [
  { id: "scanner", label: "Live Scanner", icon: ScanLine },
  { id: "history", label: "Audit History", icon: History },
  { id: "rulebook", label: "Legal Rulebook (RAG)", icon: BookOpen },
];

/**
 * Persistent top navigation header for LabelGuard AI.
 * Displays brand identity, SIH26034 tag, global search, MoCA agency badge,
 * and tab navigation across Live Scanner, Audit History, and Legal Rulebook.
 */
export default function Navbar({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  historyCount = 0,
}) {
  const handleSearchKeyDown = (event) => {
    if (event.key === "Enter" && searchQuery.trim() && activeTab === "scanner") {
      onTabChange("history");
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
      {/* Top Bar: Brand, Search, Agency Badge */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Logo & Title */}
        <button
          type="button"
          onClick={() => onTabChange("scanner")}
          className="group flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
          aria-label="Go to LabelGuard AI Live Scanner"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200 transition group-hover:bg-indigo-700">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                LabelGuard AI
              </span>
              <span className="hidden rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-indigo-700 sm:inline-flex">
                LM Rules 2011
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              SIH26034 &bull; Packaged Commodities Compliance
            </p>
          </div>
        </button>

        {/* Global Search Bar */}
        <div className="order-3 w-full md:order-2 md:max-w-md md:flex-1">
          <label htmlFor="global-search" className="sr-only">
            Search audits, categories, or legal metrology rules
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="global-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={
                activeTab === "rulebook"
                  ? "Search Legal Metrology rules (e.g. Rule 6, MRP, Net Qty)..."
                  : "Search audits by product, category, or status..."
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Agency Badge */}
        <div className="order-2 flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 md:order-3">
          <Landmark className="h-3.5 w-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
          <span className="hidden sm:inline">
            Govt. of India - Ministry of Consumer Affairs
          </span>
          <span className="sm:hidden">MoCA &bull; GoI</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav
        aria-label="Primary navigation"
        className="border-t border-slate-100 bg-white"
      >
        <div className="thin-scrollbar mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {NAV_TABS.map(({ id, label, icon }) => {
            const TabIcon = icon;
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                aria-current={isActive ? "page" : undefined}
                className={`relative inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition focus:outline-none focus-visible:bg-slate-50 ${
                  isActive
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                <TabIcon
                  className={`h-4 w-4 ${isActive ? "text-indigo-600" : "text-slate-400"}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
                {id === "history" && historyCount > 0 && (
                  <span
                    className={`ml-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      isActive
                        ? "bg-indigo-100 text-indigo-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {historyCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
