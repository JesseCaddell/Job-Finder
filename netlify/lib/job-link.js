// netlify/lib/job-link.js
//
// Recognises job-board posting links and pulls out which board they belong to.
// Pure JS with no Node APIs, so both parse-job.js (server) and the Add-job
// modal (browser) import it. Lives outside netlify/functions/ so Netlify
// doesn't deploy it as an endpoint.
//
// parseJobLink(url) -> { ats, slug, id } | null
//   ats  "greenhouse" | "lever" | "ashby"
//   slug the company's board token (the same value GREENHOUSE_BOARDS etc. hold)
//   id   the posting id, or null for a link to the whole board

export const ATS_LABEL = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" };

export function parseJobLink(raw) {
    let u;
    try { u = new URL(String(raw || "").trim()); } catch { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const parts = u.pathname.split("/").filter(Boolean);

    // job-boards.greenhouse.io/<slug>/jobs/<id>  ·  boards.greenhouse.io/<slug>/jobs/<id>
    if (/^(job-)?boards(\.eu)?\.greenhouse\.io$/.test(host)) {
        // Old embed form: /embed/job_app?for=<slug>&token=<id>
        if (parts[0] === "embed") {
            const slug = u.searchParams.get("for");
            return slug ? { ats: "greenhouse", slug: slug.toLowerCase(), id: u.searchParams.get("token") || null } : null;
        }
        if (!parts[0]) return null;
        const id = parts[1] === "jobs" && /^\d+$/.test(parts[2] || "") ? parts[2] : null;
        return { ats: "greenhouse", slug: parts[0].toLowerCase(), id };
    }

    // jobs.lever.co/<slug>/<uuid>
    if (host === "jobs.lever.co" || host === "jobs.eu.lever.co") {
        if (!parts[0]) return null;
        return { ats: "lever", slug: parts[0], id: parts[1] || null };
    }

    // jobs.ashbyhq.com/<slug>/<uuid>
    if (host === "jobs.ashbyhq.com") {
        if (!parts[0]) return null;
        return { ats: "ashby", slug: decodeURIComponent(parts[0]), id: parts[1] || null };
    }

    return null;
}
