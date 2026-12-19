// netlify/functions/ask-ai.js
//
// "Ask AI" chat proxy. Keeps ANTHROPIC_API_KEY server-side.
// Called only when the person sends a message in the AI assistant window,
// so there is no passive token spend.
//
// The browser decides what context to send (selected posting, search
// background, resume) from the person's AI settings; this function only
// forwards what it is given. Nothing is stored here.
//
// Model: ANTHROPIC_MODEL env var, default claude-haiku-4-5.
// Netlify env var required: ANTHROPIC_API_KEY
//
// In shared mode the caller must send a Supabase session token
// (see netlify/lib/verify-user.js).

import { verifyUser } from "../lib/verify-user.js";

const MAX_HISTORY = 12;          // most recent turns kept
const MAX_CHARS = 6000;          // per context block

const clip = (s, n = MAX_CHARS) => String(s || "").slice(0, n);

export async function handler(event) {
    if (event.httpMethod !== "POST") {
        return { statusCode: 405, body: "Method Not Allowed" };
    }

    const denied = await verifyUser(event);
    if (denied) return denied;

    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) {
        return { statusCode: 500, body: JSON.stringify({ error: "ANTHROPIC_API_KEY not set in Netlify env vars" }) };
    }

    let body;
    try {
        body = JSON.parse(event.body || "{}");
    } catch {
        return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON body" }) };
    }

    const { question = "", history = [], posting = null, profile = "", resume = "" } = body;
    if (!String(question).trim()) {
        return { statusCode: 400, body: JSON.stringify({ error: "Ask a question first" }) };
    }

    const parts = [
        "You are a concise, practical assistant inside a job-search board. Answer in plain language, in a few short paragraphs at most. " +
        "Use only the context below; if something is not in it, say so instead of guessing."
    ];
    if (posting) {
        parts.push(`THE POSTING THEY ARE ASKING ABOUT:
Title: ${clip(posting.title, 200)}
Company: ${clip(posting.company, 200)}
Location: ${clip(posting.loc, 200)}
Fit score: ${posting.fit == null ? "not scored yet" : posting.fit + "/100"}
Score notes: ${clip(posting.why, 600) || "(none)"}
Description:
${clip(posting.notes) || "(no description captured)"}`);
    }
    if (profile) parts.push(`THEIR SEARCH PROFILE:\n${clip(profile, 3000)}`);
    if (resume) parts.push(`THEIR RESUME:\n"""\n${clip(resume, 4000)}\n"""`);

    const turns = (Array.isArray(history) ? history : [])
        .filter(m => (m.role === "user" || m.role === "assistant") && String(m.content || "").trim())
        .slice(-MAX_HISTORY)
        .map(m => ({ role: m.role, content: clip(m.content, 2000) }));
    // The API wants the conversation to start with a user turn and alternate.
    while (turns.length && turns[0].role !== "user") turns.shift();
    const messages = [];
    for (const m of turns) {
        if (messages.length && messages[messages.length - 1].role === m.role) messages[messages.length - 1] = m;
        else messages.push(m);
    }
    if (messages.length && messages[messages.length - 1].role === "user") messages.pop();
    messages.push({ role: "user", content: clip(question, 2000) });

    try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": key,
                "anthropic-version": "2023-06-01"
            },
            body: JSON.stringify({
                model:      process.env.ANTHROPIC_MODEL || "claude-haiku-4-5",
                max_tokens: 600,
                system:     parts.join("\n\n"),
                messages
            })
        });

        if (!res.ok) {
            const err = await res.text();
            console.error("Anthropic API error:", res.status, err);
            return { statusCode: 502, body: JSON.stringify({ error: "AI service error", detail: res.status }) };
        }

        const data = await res.json();
        const answer = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim();
        return {
            statusCode: 200,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answer })
        };
    } catch (e) {
        console.error("ask-ai error:", e);
        return { statusCode: 500, body: JSON.stringify({ error: "Chat failed", detail: e.message }) };
    }
}
