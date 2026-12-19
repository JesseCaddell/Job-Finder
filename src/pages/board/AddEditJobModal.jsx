import { useRef, useState } from "react";
import FocusWindow from "../../components/FocusWindow.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useJobs } from "../../context/JobsContext.jsx";
import { addFeedSource, loadFeedSources } from "../../lib/feedSources.js";
import { domain, newId } from "../../lib/format.js";
import { importJobFromUrl } from "../../lib/jobImport.js";
import { classifyTrack } from "../../lib/tracks.js";
import { ATS_LABEL, parseJobLink } from "../../../netlify/lib/job-link.js";

const SOURCES = ["LinkedIn", "Welcome to the Jungle", "Handshake", "USAJOBS", "Greenhouse", "Lever", "Ashby", "Company site", "Auto feed", "Referral", "Other"];
const prettify = slug => String(slug || "").replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase()).trim();

// Prefill company/source from a pasted posting URL.
function guessFromUrl(url, current) {
    const d = domain(url);
    const next = {};
    if (d && !current.company) {
        const guess = d.split(".")[0];
        next.company = guess.charAt(0).toUpperCase() + guess.slice(1);
    }
    if (/linkedin/.test(d)) next.src = "LinkedIn";
    else if (/welcometothejungle|wttj/.test(d)) next.src = "Welcome to the Jungle";
    else if (/joinhandshake/.test(d)) next.src = "Handshake";
    else if (/usajobs/.test(d)) next.src = "USAJOBS";
    else if (d) next.src = "Company site";
    return next;
}

/* Add a job (the Focus "Add posting" window), or edit one when `job` is given
   (both use the Focus window). Pasting a link reads the posting and
   fills the fields; the source, tags and description come from it too. */
export default function AddEditJobModal({ job, onClose }) {
    const { jobs, saveJob, who } = useJobs();
    const toast = useToast();
    const [f, setF] = useState(job
        ? { url: job.url || "", title: job.title || "", company: job.company || "", loc: job.loc || "", src: job.src || "Other", tags: (job.tags || []).join(", "), notes: job.notes || "" }
        : { url: "", title: "", company: "", loc: "", src: "Other", tags: "", notes: "" });
    const set = k => e => setF(prev => ({ ...prev, [k]: e.target.value }));

    // Paste-a-link import: reads the posting (parse-job function) and fills the form.
    const [importing, setImporting] = useState(false);
    const [note, setNote] = useState(null);            // { kind: "ok" | "err", text }
    const [source, setSource] = useState(null);        // { ats, slug } when the link is a Greenhouse/Lever/Ashby posting
    const [sourceKnown, setSourceKnown] = useState(false);   // already in env vars or the app's feed sources
    const [addSource, setAddSource] = useState(false);
    const [postedAt, setPostedAt] = useState(null);
    const lastImported = useRef(job?.url || "");

    const runImport = async (raw, { force = false } = {}) => {
        const url = (raw || "").trim();
        if (!/^https?:\/\//i.test(url) || importing) return;
        if (!force && url === lastImported.current) return;
        lastImported.current = url;

        // The checkbox waits for the server's answer (it alone can see the Netlify
        // env vars). The app's own feed_sources list is loaded now so it's ready.
        const link = parseJobLink(url);
        const linkSource = link ? { ats: link.ats, slug: link.slug } : null;
        setSource(null); setAddSource(false); setSourceKnown(false);
        const have = linkSource ? await loadFeedSources() : [];
        const inApp = !!linkSource && have.some(x => x.ats === linkSource.ats && x.slug.toLowerCase() === linkSource.slug.toLowerCase());

        setImporting(true); setNote(null);
        try {
            const out = await importJobFromUrl(url);
            const j = out.job;
            setPostedAt(j.postedAt || null);
            if (out.source) { setSource(out.source); setSourceKnown(inApp || out.sourceInEnv); }
            setF(prev => {
                const guessed = guessFromUrl(url, { company: "x" });   // src only — company comes from the posting
                return {
                    ...prev,
                    url: j.url || url,
                    title: j.title || prev.title,
                    company: j.company || prev.company,
                    loc: j.location || prev.loc,
                    notes: j.description || prev.notes,
                    src: out.source ? ATS_LABEL[out.source.ats] : (guessed.src || prev.src)
                };
            });
            const dup = jobs.find(x => x.url && x.url === (j.url || url) && x.id !== job?.id);
            setNote(dup
                ? { kind: "err", text: `Already on your board: "${dup.title}".` }
                : { kind: "ok", text: "Filled in from the posting. Check it over, then save." });
        } catch (e) {
            // Offer the feed-source checkbox only when the server could check the
            // Netlify env vars; otherwise we might add a company that's already there.
            if (e.source && e.envKnown) { setSource(e.source); setSourceKnown(inApp || e.sourceInEnv); }
            if (!job) setF(prev => ({ ...prev, ...guessFromUrl(url, prev) }));   // best guess from the domain
            setNote({ kind: "err", text: e.message });
        } finally {
            setImporting(false);
        }
    };

    const save = async () => {
        const data = {
            url: f.url.trim(), title: f.title.trim(), company: f.company.trim(), loc: f.loc.trim(),
            src: f.src, tags: f.tags.split(",").map(t => t.trim()).filter(Boolean), notes: f.notes.trim()
        };
        if (!data.title && !data.url) { toast("Add at least a title or a link"); return; }
        if (postedAt) data.postedAt = postedAt;
        if (!job && data.url && jobs.some(x => x.url === data.url)
            && !window.confirm("A job with this link is already on your board. Add it again?")) return;

        if (job) {
            const titleChanged = data.title !== job.title;
            const updated = { ...job, ...data };
            if (titleChanged || !updated.track) updated.track = classifyTrack(updated.title);
            await saveJob(updated);
            toast("Saved");
        } else {
            await saveJob({
                id: newId(), added: Date.now(), by: who,
                status: "new", fit: null, why: "",
                history: [{ s: "new", t: Date.now(), by: who }],
                track: classifyTrack(data.title),
                ...data
            });
            toast("Added to your board");
        }
        if (addSource && source) {
            const name = f.company.trim() || prettify(source.slug);
            const { added } = await addFeedSource({ ...source, name });
            toast(added ? `${name} added to your feed sources — Pull feed will include it` : `${name} is already a feed source`);
        }
        onClose();
    };

    if (!job) {
        return (
            <FocusWindow title="Add job" subtitle="Add a posting directly to New." onClose={onClose} width={442}>
                <div className="fx-field">
                    <label htmlFor="add-url">Posting URL</label>
                    <input
                        id="add-url" className="fx-input" value={f.url} onChange={set("url")} autoFocus placeholder="https://"
                        onPaste={e => runImport(e.clipboardData.getData("text"))}
                        onBlur={() => runImport(f.url)}
                        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); runImport(f.url, { force: true }); } }}
                    />
                    {importing && <small className="fx-note">Reading the posting…</small>}
                    {note && <small className={"fx-note" + (note.kind === "err" ? " err" : "")}>{note.text}</small>}
                </div>
                {source && (sourceKnown
                    ? <p className="fx-note">✓ {f.company.trim() || prettify(source.slug)} is already one of your feed sources.</p>
                    : (
                        <label className="fx-check">
                            <input type="checkbox" checked={addSource} onChange={e => setAddSource(e.target.checked)} />
                            <span>Also add <b>{f.company.trim() || prettify(source.slug)}</b> to my feed sources ({ATS_LABEL[source.ats]}), so Pull feed checks their openings</span>
                        </label>
                    ))}
                <div className="fx-field">
                    <label htmlFor="add-title">Job title</label>
                    <input id="add-title" className="fx-input" value={f.title} onChange={set("title")} placeholder="Enter job title" />
                </div>
                <div className="fx-field">
                    <label htmlFor="add-company">Company</label>
                    <input id="add-company" className="fx-input" value={f.company} onChange={set("company")} placeholder="Enter company name" />
                </div>
                <div className="fx-field">
                    <label htmlFor="add-loc">Location</label>
                    <input id="add-loc" className="fx-input" value={f.loc} onChange={set("loc")} placeholder="Enter location or remote" />
                </div>
                <div className="fx-row">
                    <button type="button" className="fx-btn" onClick={onClose}>Cancel</button>
                    <button type="button" className="fx-btn primary" onClick={save}>Add to New</button>
                </div>
            </FocusWindow>
        );
    }

    return (
        <FocusWindow title="Edit job" subtitle="Changes save to the board and the next score uses them." onClose={onClose} width={520}>
            <div className="fx-field">
                <label htmlFor="edit-url">Link to the posting</label>
                <div className="fx-row">
                    <input
                        id="edit-url" className="fx-input grow" value={f.url} onChange={set("url")} placeholder="https://"
                        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); runImport(f.url, { force: true }); } }}
                    />
                    <button type="button" className="fx-btn" onClick={() => runImport(f.url, { force: true })} disabled={importing || !f.url.trim()}>
                        {importing ? "Reading…" : "Fetch details"}
                    </button>
                </div>
                {note && <small className={"fx-note" + (note.kind === "err" ? " err" : "")}>{note.text}</small>}
            </div>
            {source && (sourceKnown
                ? <p className="fx-note">✓ {f.company.trim() || prettify(source.slug)} is already one of your feed sources.</p>
                : (
                    <label className="fx-check">
                        <input type="checkbox" checked={addSource} onChange={e => setAddSource(e.target.checked)} />
                        <span>Also add <b>{f.company.trim() || prettify(source.slug)}</b> to my feed sources ({ATS_LABEL[source.ats]}), so Pull feed checks their openings</span>
                    </label>
                ))}
            <div className="fx-row">
                <div className="fx-field grow"><label htmlFor="edit-title">Role title</label><input id="edit-title" className="fx-input" value={f.title} onChange={set("title")} placeholder="Technical Project Manager" /></div>
                <div className="fx-field grow"><label htmlFor="edit-company">Company</label><input id="edit-company" className="fx-input" value={f.company} onChange={set("company")} placeholder="Acme Co." /></div>
            </div>
            <div className="fx-row">
                <div className="fx-field grow"><label htmlFor="edit-loc">Location</label><input id="edit-loc" className="fx-input" value={f.loc} onChange={set("loc")} placeholder="Seattle, WA / Remote" /></div>
                <div className="fx-field grow"><label htmlFor="edit-src">Source</label>
                    <select id="edit-src" className="fx-input fx-select" value={f.src} onChange={set("src")}>
                        {SOURCES.map(s => <option key={s}>{s}</option>)}
                    </select>
                </div>
            </div>
            <div className="fx-field">
                <label htmlFor="edit-tags">Tags <span className="fx-note">(comma separated)</span></label>
                <input id="edit-tags" className="fx-input" value={f.tags} onChange={set("tags")} placeholder="remote, product owner, hybrid, senior" />
            </div>
            <div className="fx-field">
                <label htmlFor="edit-notes">Notes / job description <span className="fx-note">(paste the JD for better AI scoring)</span></label>
                <textarea id="edit-notes" className="fx-textarea" value={f.notes} onChange={set("notes")} placeholder="Paste the description, or jot why this caught your eye…" />
            </div>
            <div className="fx-row">
                <button type="button" className="fx-btn" onClick={onClose}>Cancel</button>
                <button type="button" className="fx-btn primary" onClick={save}>Save changes</button>
            </div>
        </FocusWindow>
    );
}
