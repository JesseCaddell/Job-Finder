import { useRef } from "react";
import FocusWindow from "../../components/FocusWindow.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { useJobs } from "../../context/JobsContext.jsx";
import { stageMeta } from "../../lib/stages.js";

const RESUME_ACCEPT = ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function Section({ title, children }) {
    return <div className="detail-section"><span className="fx-row-title">{title}</span><div className="fx-row-desc">{children}</div></div>;
}

function AiPanel({ j, who, onDraft, onCopy }) {
    const verdict = j.feedback?.verdict || (j.fit >= 75 ? "Strong match" : j.fit >= 50 ? "Worth applying" : "Reach / weak match");
    const when = j.scoredAt ? new Date(j.scoredAt).toLocaleDateString() : "";
    const byline = [who, when ? "scored " + when : ""].filter(Boolean).join(" · ");
    return (
        <section className="fx-card">
            <h3>{j.fit} / 100 fit</h3>
            <p className="fx-row-title">{verdict}{byline && <span className="fx-row-desc"> · {byline}</span>}</p>
            {j.feedback?.strengths && <Section title="Strengths">{j.feedback.strengths}</Section>}
            {j.feedback?.gaps && <Section title="Gaps / watch-outs">{j.feedback.gaps}</Section>}
            {j.feedback?.recommendation && <Section title="Recommendation">{j.feedback.recommendation}</Section>}
            {!j.feedback && j.why && <Section title="Note">{j.why}</Section>}
            {j.resumeFilename && <Section title="Scored against">{j.resumeFilename}</Section>}
            {j.improvements?.text ? (
                <Section title="Draft improvements">
                    <div style={{ whiteSpace: "pre-wrap" }}>{j.improvements.text}</div>
                    <button type="button" className="fx-btn" style={{ marginTop: 8 }} onClick={onCopy}>Copy to clipboard</button>
                </Section>
            ) : j.fit >= 60 && (
                <button type="button" className="fx-btn soft fx-self-start" onClick={onDraft}>✦ Draft improvements</button>
            )}
        </section>
    );
}

/* The role's full record: posting link, tags, AI feedback, notes, history, and
   the heavier actions (re-score, score another resume, edit, delete). */
export default function DetailsModal({ jobId, actions, onEdit, onClose }) {
    const { jobs } = useJobs();
    const { account } = useApp();
    const toast = useToast();
    const fileInput = useRef(null);
    const j = jobs.find(x => x.id === jobId);
    if (!j) return null;

    const history = (j.history || []).slice().reverse();
    const subtitle = [j.company || "—", j.loc || "—", j.src].filter(Boolean).join(" · ");

    return (
        <FocusWindow title={j.title || "Role"} subtitle={subtitle} onClose={onClose} width={520}>
            {j.url && <a className="fx-btn fx-self-start" href={j.url} target="_blank" rel="noopener noreferrer">Open posting ↗</a>}
            {j.tags?.length > 0 && <div className="archived-tags">{j.tags.map(t => <span className="fx-tag plain" key={t}>{t}</span>)}</div>}
            {j.fit != null && (
                <AiPanel
                    j={j} who={account?.name || ""}
                    onDraft={() => actions.draft(j.id)}
                    onCopy={() => { navigator.clipboard.writeText(j.improvements.text); toast("Copied to clipboard"); }}
                />
            )}
            {j.notes && <Section title="Notes"><span style={{ whiteSpace: "pre-wrap" }}>{j.notes}</span></Section>}
            <div className="detail-section">
                <span className="fx-row-title">History</span>
                {history.length ? history.map((h, i) => (
                    <div className="detail-hist" key={i}>
                        <i style={{ background: h.type === "score" ? "var(--text-2)" : stageMeta(h.s).color }} />
                        <span>
                            {h.type === "score"
                                ? <><b>Scored {h.fit}/100</b>{h.resumeFilename ? " against " + h.resumeFilename : ""}</>
                                : <b>{stageMeta(h.s).label}</b>}
                            {" — "}{h.by || "?"} · {new Date(h.t).toLocaleDateString()}
                        </span>
                    </div>
                )) : <span className="fx-row-desc">No history yet.</span>}
            </div>
            <input
                ref={fileInput} type="file" accept={RESUME_ACCEPT} style={{ display: "none" }}
                onChange={e => { const f = e.target.files[0]; e.target.value = ""; if (f) actions.scoreWithNewResume(j.id, f); }}
            />
            <hr className="fx-rule" />
            <div className="fx-row" style={{ flexWrap: "wrap" }}>
                <button type="button" className="fx-btn soft" onClick={() => { onClose(); actions.scoreOne(j.id); }}>✦ Re-score fit</button>
                {j.fit != null && <button type="button" className="fx-btn" onClick={() => fileInput.current.click()}>✦ Score additional resume</button>}
                <span className="fx-spacer" />
                <button type="button" className="fx-btn" onClick={() => { onClose(); onEdit(j); }}>Edit</button>
                <button
                    type="button" className="fx-btn danger"
                    onClick={async () => { if (await actions.deleteJob(j.id, "Delete this role from the board?")) onClose(); }}
                >Delete</button>
            </div>
        </FocusWindow>
    );
}
