import { store } from "./store.js";

/* Per-device display and AI preferences from the Focus design (Board settings
   and Workspace settings). They live in this browser, not in the shared
   Supabase settings row: nothing here changes what the other board member sees. */
const KEY = "pipeline_prefs";

export const THEMES = [
    { id: "focus-light", label: "Focus Light", note: "Cool gray · Cobalt", swatches: ["#f5f7fb", "#ffffff", "#eaeff6", "#194ad4", "#162236"] },
    { id: "midnight", label: "Midnight · Dark mode", note: "Dark navy · Periwinkle", swatches: ["#101522", "#192233", "#212c40", "#aab9ff", "#ebf1fc"] },
    { id: "parchment", label: "Parchment", note: "Warm ivory · Clay", swatches: ["#f7f1e7", "#fffbf4", "#efe5d7", "#93402c", "#2f2520"] },
    { id: "sea-glass", label: "Sea Glass", note: "Pale mint · Teal", swatches: ["#eef6f3", "#fcfffe", "#e1eee9", "#0f6c61", "#14322c"] }
];

// The five roles and swatches offered by the Custom palette editor.
export const CUSTOM_ROLES = [
    { key: "background", label: "Background", hint: "Page behind the board", options: [["Cool gray", "#f5f7fb"], ["Ivory", "#faf3e6"], ["Mist", "#eef6f3"], ["Lilac", "#f3f0fa"], ["Blush", "#fbf0f2"]] },
    { key: "surface", label: "Surface", hint: "Cards and panels", options: [["White", "#ffffff"], ["Cream", "#fffbf3"], ["Frost", "#f5fafe"], ["Mint", "#f4fbf7"], ["Pearl", "#fcf7fc"]] },
    { key: "columns", label: "Columns", hint: "Pipeline column surfaces", options: [["Blue gray", "#eaeff6"], ["Sand", "#efe5d7"], ["Sea glass", "#e1eee9"], ["Lavender", "#eee6f6"], ["Rose", "#f1e3e7"]] },
    { key: "accent", label: "Accent", hint: "Buttons, links, and selection", options: [["Cobalt", "#194ad4"], ["Teal", "#0f6c61"], ["Clay", "#93402c"], ["Plum", "#694298"], ["Berry", "#9b305e"]] },
    { key: "text", label: "Text", hint: "Headings and primary labels", options: [["Ink", "#162236"], ["Graphite", "#22262d"], ["Forest", "#163b32"], ["Espresso", "#362920"], ["Aubergine", "#392645"]] }
];

export const DEFAULT_CUSTOM = Object.fromEntries(CUSTOM_ROLES.map(r => [r.key, r.options[0][1]]));

export const HISTORY_OPTIONS = [
    { days: 7, label: "7 days" }, { days: 30, label: "30 days" }, { days: 90, label: "90 days" }, { days: 0, label: "Keep until cleared" }
];

export const DEFAULT_PREFS = {
    theme: "focus-light",
    custom: DEFAULT_CUSTOM,
    sidebarCollapsed: false,
    rememberSidebar: true,
    hideEmptyColumns: false,
    hiddenColumns: [],
    density: "compact",
    cardFields: { location: true, fit: true, source: false, age: false },
    ai: {
        autoScore: false,              // scoring stays manual unless this is switched on
        explanations: true,
        useSelectedPosting: true,
        useSearchBackground: true,
        useResume: false,
        historyDays: 30
    }
};

export function loadPrefs() {
    const saved = store.get(KEY) || {};
    return {
        ...DEFAULT_PREFS, ...saved,
        custom: { ...DEFAULT_CUSTOM, ...(saved.custom || {}) },
        cardFields: { ...DEFAULT_PREFS.cardFields, ...(saved.cardFields || {}) },
        ai: { ...DEFAULT_PREFS.ai, ...(saved.ai || {}) },
        hiddenColumns: Array.isArray(saved.hiddenColumns) ? saved.hiddenColumns : []
    };
}

export const savePrefs = prefs => store.set(KEY, prefs);

/* Writes the chosen scheme to <html> so tokens.css takes over. */
export function applyTheme(prefs) {
    const root = document.documentElement;
    if (prefs.theme === "focus-light") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", prefs.theme);
    for (const [k, v] of Object.entries(prefs.custom)) root.style.setProperty(`--custom-${k}`, v);
    const d = prefs.density === "comfortable";
    root.style.setProperty("--density-card-padding", d ? "12px" : "8px");
    root.style.setProperty("--density-card-gap", d ? "10px" : "7px");
    root.style.setProperty("--density-between-cards", d ? "12px" : "8px");
}
