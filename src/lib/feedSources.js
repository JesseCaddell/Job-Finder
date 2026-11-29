import { loadSettings, saveSettings } from "./data.js";

/* Companies the person added to the feed from inside the app (Add a job →
   "Also add … to my feed sources"). Stored in settings.feed_sources as
   [{ ats: "greenhouse" | "lever" | "ashby", slug, name }] and merged with the
   Netlify env-var lists by fetch-jobs.js. */

const same = (a, b) => a.ats === b.ats && a.slug.toLowerCase() === b.slug.toLowerCase();

export async function loadFeedSources() {
    return (await loadSettings()).feed_sources || [];
}

/* Returns { added: false } when it was already on the list. */
export async function addFeedSource(source) {
    const list = await loadFeedSources();
    if (list.some(s => same(s, source))) return { added: false, list };
    const next = [...list, { ats: source.ats, slug: source.slug, name: source.name || source.slug }];
    await saveSettings({ feed_sources: next });
    return { added: true, list: next };
}

export async function removeFeedSource(source) {
    const next = (await loadFeedSources()).filter(s => !same(s, source));
    await saveSettings({ feed_sources: next });
    return next;
}

/* { greenhouse: [slug…], lever: […], ashby: […] } — the shape fetch-jobs.js expects. */
export function boardsBySource(sources) {
    const out = { greenhouse: [], lever: [], ashby: [] };
    (sources || []).forEach(s => { if (out[s.ats]) out[s.ats].push(s.slug); });
    return out;
}
