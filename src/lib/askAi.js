import { aiConfigured, aiHeaders, AI_OFF_MSG, CONFIG } from "./config.js";
import { loadSettings } from "./data.js";
import { DEFAULT_PROFILE } from "./defaults.js";
import { store } from "./store.js";
import { pickResume } from "./tracks.js";

export { aiConfigured, AI_OFF_MSG };

/* The AI assistant window. Each question goes to /.netlify/functions/ask-ai,
   which holds the Anthropic key. What is sent with it follows the AI settings
   (selected posting, search background, resume). */

const ASK_URL = () => CONFIG.askUrl || "/.netlify/functions/ask-ai";
const CHAT_KEY = "pipeline_chats";
const DAY_MS = 24 * 60 * 60 * 1000;
export const GENERAL_CHAT = "general";

// Chats are kept in this browser, one thread per posting, for the number of
// days chosen in AI settings (0 = until cleared).
function readAll() { return store.get(CHAT_KEY) || {}; }

export function loadChat(threadId, historyDays) {
    const cutoff = historyDays ? Date.now() - historyDays * DAY_MS : 0;
    return (readAll()[threadId] || []).filter(m => m.t >= cutoff);
}

export function saveChat(threadId, messages) {
    store.set(CHAT_KEY, { ...readAll(), [threadId]: messages });
}

export const clearChats = () => store.del(CHAT_KEY);

// Drops anything past the retention window; called when the assistant opens.
export function pruneChats(historyDays) {
    if (!historyDays) return;
    const all = readAll();
    const cutoff = Date.now() - historyDays * DAY_MS;
    const next = {};
    for (const [id, msgs] of Object.entries(all)) {
        const keep = msgs.filter(m => m.t >= cutoff);
        if (keep.length) next[id] = keep;
    }
    store.set(CHAT_KEY, next);
}

/* Resolves { answer, source } — `source` names what the answer could draw on. */
export async function askAi({ question, history, job, ai }) {
    const settings = (ai.useSearchBackground || ai.useResume) ? await loadSettings() : {};
    const used = [];
    const body = { question, history: history.map(m => ({ role: m.role, content: m.content })) };
    if (job && ai.useSelectedPosting) {
        body.posting = { title: job.title, company: job.company, loc: job.loc, notes: job.notes, fit: job.fit, why: job.feedback?.summary || job.why };
        used.push("posting details");
    }
    if (ai.useSearchBackground) { body.profile = settings.profile || DEFAULT_PROFILE; used.push("search profile"); }
    if (ai.useResume) {
        const text = pickResume(settings, job || { title: "" }).text;
        if (text) { body.resume = text; used.push("resume"); }
    }

    const res = await fetch(ASK_URL(), { method: "POST", headers: await aiHeaders(), body: JSON.stringify(body) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const out = await res.json();
    return { answer: out.answer || "", source: used.length ? "Source: " + used.join(" and ") : "Source: your question only" };
}
