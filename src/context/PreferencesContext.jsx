import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { applyTheme, DEFAULT_CUSTOM, loadPrefs, savePrefs } from "../lib/preferences.js";

const PreferencesContext = createContext(null);

/* Display and AI preferences for this browser. Applies the color scheme and
   card density to <html> whenever they change. */
export function PreferencesProvider({ children }) {
    const [prefs, setPrefs] = useState(loadPrefs);

    useEffect(() => { applyTheme(prefs); }, [prefs.theme, prefs.custom, prefs.density]);   // eslint-disable-line react-hooks/exhaustive-deps

    // `patch` may be an object or a function of the current prefs.
    const update = useCallback(patch => {
        setPrefs(prev => {
            const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
            savePrefs(next);
            return next;
        });
    }, []);

    const value = useMemo(() => ({
        prefs, update,
        setAi: p => update(prev => ({ ai: { ...prev.ai, ...p } })),
        setCardField: (k, on) => update(prev => ({ cardFields: { ...prev.cardFields, [k]: on } })),
        setCustomColor: (role, hex) => update(prev => ({ theme: "custom", custom: { ...prev.custom, [role]: hex } })),
        resetCustom: () => update({ custom: DEFAULT_CUSTOM }),
        toggleColumn: key => update(prev => ({
            hiddenColumns: prev.hiddenColumns.includes(key) ? prev.hiddenColumns.filter(k => k !== key) : [...prev.hiddenColumns, key]
        })),
        showAllColumns: () => update({ hiddenColumns: [], hideEmptyColumns: false })
    }), [prefs, update]);

    return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePrefs() {
    const ctx = useContext(PreferencesContext);
    if (!ctx) throw new Error("usePrefs must be used inside <PreferencesProvider>");
    return ctx;
}
