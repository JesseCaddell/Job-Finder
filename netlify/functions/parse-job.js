// netlify/functions/parse-job.js
//
// Turns a pasted job-posting link into the fields the Add-a-job form needs.
// Called by the Add-a-job modal; never runs on its own.
//
//   POST { url }  ->  { job: { title, company, location, description, postedAt, url },
//                       source: { ats, slug } | null,   // the company's job board, when recognised
//                       sourceInEnv: boolean,            // already in the GREENHOUSE_BOARDS etc. env vars
//                       via: "greenhouse" | "lever" | "ashby" | "page" }
//   errors        ->  { error: "<message for the person>" }
//
// Two routes:
//   1. Greenhouse / Lever / Ashby links: the board's public API returns that one
//      posting as structured data. No AI, no scraping (and these pages are
//      JavaScript-rendered, so scraping them wouldn't work anyway).
//   2. Any other page: fetch it, use its JobPosting structured data when it has
//      one, and ask Claude only for what's missing (title/company/location).
//      The description is the page's own text, not AI output, so it is cheap
//      and can't be paraphrased. Sites that block bots (LinkedIn, Handshake,
//      WTTJ) fail with a clear message and the person fills the form by hand.
//
// Env: ANTHROPIC_API_KEY (only the fallback route needs it), ANTHROPIC_MODEL
// (default claude-haiku-4-5). In shared mode the caller must send a Supabase
// session token (see netlify/lib/verify-user.js).

import { verifyUser } from "../lib/verify-user.js";
import { parseJobLink, ATS_LABEL } from "../lib/job-link.js";
import { decodeEntities, htmlToText } from "../lib/html.js";

const DESC_CAP = 10000;
const FETCH_TIMEOUT_MS = 8000;
const UA = "Mozilla/5.0 (compatible; JobFinder/1.0; +personal job tracker)";

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const fail = (statusCode, error) => json(statusCode, { error });

const prettify = slug => String(slug || "").replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase()).trim();
const envList = name => (process.env[name] || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
const ENV_FOR = { greenhouse: "GREENHOUSE_BOARDS", lever: "LEVER_COMPANIES", ashby: "ASHBY_COMPANIES" };

// Basic guard so the function can't be pointed at the server's own network.
function isPublicHttpUrl(raw) {
    let u;
    try { u = new URL(raw); } catch { return false; }
    if (!/^https?:$/.test(u.protocol)) return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return false;
    if (h.startsWith("[") || h.includes(":")) return false;                       // IPv6 literals
    const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (m) {
        const [a, b] = [+m[1], +m[2]];
        if (a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return false;
    }
    return true;
}

async function getJson(url) {
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return { ok: r.ok, status: r.status, data: r.ok ? await r.json() : null };
}

/* ─── Route 1: ATS APIs ─── */

async function fromGreenhouse({ slug, id }) {
    const [job, board] = await Promise.all([
        getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(id)}`),
        getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}`).catch(() => ({ data: null }))
    ]);
    if (!job.ok) return { missing: job.status === 404 };
    const j = job.data;
    return {
        title: j.title || "",
        company: j.company_name || board.data?.name || prettify(slug),
        location: j.location?.name || "",
        description: htmlToText(decodeEntities(j.content || "")).slice(0, DESC_CAP),
        postedAt: j.first_published || j.updated_at || null,
        url: j.absolute_url || ""
    };
}

async function fromLever({ slug, id }) {
    const r = await getJson(`https://api.lever.co/v0/postings/${encodeURIComponent(slug)}/${encodeURIComponent(id)}`);
    if (!r.ok) return { missing: r.status === 404 };
    const j = r.data;
    return {
        title: j.text || "",
        company: prettify(slug),
        location: j.categories?.location || "",
        description: (j.descriptionPlain || htmlToText(j.description || "")).slice(0, DESC_CAP),
        postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
        url: j.hostedUrl || ""
    };
}

async function fromAshby({ slug, id }) {
    // Ashby's public API lists a whole board; there's no single-posting endpoint.
    const r = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`);
    if (!r.ok) return { missing: r.status === 404 };
    const j = (r.data.jobs || []).find(x => x.id === id || (x.jobUrl || "").includes(id));
    if (!j) return { missing: true };
    return {
        title: j.title || "",
        company: prettify(slug),
        location: j.location || "",
        description: (j.descriptionPlain || htmlToText(decodeEntities(j.descriptionHtml || ""))).slice(0, DESC_CAP),
        postedAt: j.publishedAt || null,
        url: j.jobUrl || ""
    };
}

const ATS_FETCHERS = { greenhouse: fromGreenhouse, lever: fromLever, ashby: fromAshby };

/* ─── Route 2: any other page ─── */

function jobPostingFromJsonLd(html) {
    const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    const stack = [];
    for (const [, body] of blocks) { try { stack.push(JSON.parse(body.trim())); } catch { /* skip malformed block */ } }
    while (stack.length) {
        const n = stack.pop();
        if (Array.isArray(n)) { stack.push(...n); continue; }
        if (!n || typeof n !== "object") continue;
        if (n["@graph"]) stack.push(n["@graph"]);
        const type = [].concat(n["@type"] || []);
        if (type.includes("JobPosting")) return n;
    }
    return null;
}

function locationFromJsonLd(p) {
    const places = [].concat(p.jobLocation || []);
    const names = places.map(pl => {
        const a = pl?.address || {};
        return [a.addressLocality, a.addressRegion || a.addressCountry].filter(x => typeof x === "string" && x).join(", ");
    }).filter(Boolean);
    if (/TELECOMMUTE/i.test(p.jobLocationType || "")) names.push("Remote");
    return [...new Set(names)].join("; ");
}

const metaContent = (html, prop) =>
    decodeEntities((html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i")) ||
        html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i")) || [])[1] || "");

async function askClaude(key, page) {
    const prompt = `Extract the job posting details from this web page. Return ONLY a minified JSON object, no markdown:
{"isJobPosting":<true|false>,"title":"<role title only>","company":"<hiring company name>","location":"<location(s) as written, or Remote; empty string if none>"}
If the page is not a single job posting (login wall, error page, list of jobs), set isJobPosting to false.

URL: ${page.url}
Page title: ${page.title}
Site name: ${page.siteName}
Page text:
"""
${page.text.slice(0, 8000)}
"""`;
    const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
            model: process.env.ANTHROPIC_MODEL || "claude-haiku-4-5",
            max_tokens: 300,
            messages: [{ role: "user", content: prompt }]
        })
    });
    if (!res.ok) { console.error("Anthropic API error:", res.status, await res.text()); throw new Error("AI service error"); }
    const data = await res.json();
    const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("").replace(/```json|```/g, "").trim();
    return JSON.parse(text);
}

async function fromPage(url) {
    let res;
    try {
        res = await fetch(url, { redirect: "follow", headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    } catch (e) {
        return { error: "Couldn't reach that page. Fill in the details by hand." };
    }
    if (!res.ok) {
        const blocked = [401, 403, 429, 999].includes(res.status);
        return { error: blocked ? "That site blocks automated reading (it needs a sign-in or rejects bots). Fill in the details by hand." : `That page returned an error (${res.status}). It may be closed.` };
    }
    if (!/html/i.test(res.headers.get("content-type") || "")) return { error: "That link isn't a web page. Fill in the details by hand." };
    const html = (await res.text()).slice(0, 2_000_000);

    const ld = jobPostingFromJsonLd(html);
    const stripped = html.replace(/<(nav|header|footer|aside|form)\b[\s\S]*?<\/\1>/gi, " ");
    const pageText = htmlToText(stripped);
    const ldText = ld?.description ? htmlToText(decodeEntities(String(ld.description))) : "";
    const description = (ldText.length >= 200 ? ldText : pageText).slice(0, DESC_CAP);

    let title = ld?.title ? decodeEntities(String(ld.title)).trim() : "";
    let company = ld?.hiringOrganization ? decodeEntities(String(ld.hiringOrganization.name || ld.hiringOrganization)).trim() : "";
    let location = ld ? locationFromJsonLd(ld) : "";

    if (!ld && pageText.length < 200) {
        return { error: "Couldn't read any posting text from that page. It's probably built with JavaScript or behind a sign-in. Fill in the details by hand." };
    }

    // Structured data already names the role and company; otherwise ask the AI.
    if (!title || !company) {
        const key = process.env.ANTHROPIC_API_KEY;
        if (!key) return { error: "Reading this site needs AI. Set ANTHROPIC_API_KEY in Netlify, or fill in the details by hand." };
        try {
            const ai = await askClaude(key, {
                url, text: description || pageText,
                title: decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").trim(),
                siteName: metaContent(html, "og:site_name")
            });
            if (ai.isJobPosting === false) return { error: "That doesn't look like a single job posting. Fill in the details by hand." };
            title = title || String(ai.title || "").trim();
            company = company || String(ai.company || "").trim();
            location = location || String(ai.location || "").trim();
        } catch (e) {
            console.error("parse-job AI step failed:", e);
            return { error: "The AI couldn't read that page. Fill in the details by hand." };
        }
    }
    if (!title) return { error: "Couldn't find a job title on that page. Fill in the details by hand." };

    return { title, company, location, description, postedAt: ld?.datePosted ? new Date(ld.datePosted).toISOString() : null, url: "" };
}

/* ─── Handler ─── */

export async function handler(event) {
    if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };

    const denied = await verifyUser(event);
    if (denied) return denied;

    let url = "";
    try { url = String(JSON.parse(event.body || "{}").url || "").trim(); } catch { return fail(400, "Invalid JSON body"); }
    if (!isPublicHttpUrl(url)) return fail(400, "That doesn't look like a web link.");

    const link = parseJobLink(url);
    const source = link ? { ats: link.ats, slug: link.slug } : null;
    const sourceInEnv = !!link && envList(ENV_FOR[link.ats]).includes(link.slug.toLowerCase());

    try {
        let job, via = "page";
        if (link) {
            if (!link.id) return fail(422, `That's a link to ${prettify(link.slug)}'s whole ${ATS_LABEL[link.ats]} board, not one posting. Paste a link to a specific job.`);
            via = link.ats;
            job = await ATS_FETCHERS[link.ats](link);
            if (job.missing) return json(422, { error: `${ATS_LABEL[link.ats]} has no open posting at that link. It may have been closed.`, source, sourceInEnv });
        } else {
            job = await fromPage(url);
            if (job.error) return fail(422, job.error);
        }
        const { missing, error, ...fields } = job;
        const clean = v => (typeof v === "string" ? v.replace(/^[\s\-–—]+|[\s\-–—]+$/g, "") : v);
        return json(200, {
            job: { ...fields, title: clean(fields.title), company: clean(fields.company), location: clean(fields.location), url: fields.url || url },
            source, sourceInEnv, via
        });
    } catch (e) {
        console.error("parse-job error:", e);
        return json(502, { error: "Couldn't read that posting right now. Try again, or fill in the details by hand.", source, sourceInEnv });
    }
}
