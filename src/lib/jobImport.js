import { aiHeaders, CONFIG } from "./config.js";

/* Reads a pasted posting link through /.netlify/functions/parse-job (Greenhouse,
   Lever and Ashby via their public APIs; anything else via page + AI).
   Resolves { job: { title, company, location, description, postedAt, url },
   source: { ats, slug } | null, sourceInEnv, via }. Rejects with an Error whose
   message is safe to show the person. */
export async function importJobFromUrl(url) {
    let res;
    try {
        res = await fetch(CONFIG.parseJobUrl, { method: "POST", headers: await aiHeaders(), body: JSON.stringify({ url }) });
    } catch (e) {
        throw Object.assign(new Error("Couldn't reach the import service. Fill in the details by hand."), { envKnown: false });
    }
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON error body */ }
    if (!res.ok || !data?.job) {
        const err = new Error(data?.error || `Import failed (HTTP ${res.status}). Fill in the details by hand.`);
        err.source = data?.source || null;
        err.sourceInEnv = !!data?.sourceInEnv;
        // Only the server can see the Netlify env vars. No boolean back means we
        // couldn't tell whether this company is already a source.
        err.envKnown = typeof data?.sourceInEnv === "boolean";
        throw err;
    }
    return data;
}
