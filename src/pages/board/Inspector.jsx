import { Link } from "react-router-dom";
import Icon from "../../components/Icon.jsx";
import { timeAgoLong } from "../../lib/format.js";
import { attemptCount, STAGES, stageMeta } from "../../lib/stages.js";
import { classifyTrack, TRACK_LABEL } from "../../lib/tracks.js";

/* The right-hand "Posting details" panel. Follows the Focus frame; the stage
   menu, Open posting and Full details are additions that keep what the old
   Details dialog offered (keyboard stage changes, history, edit, delete). */
export default function Inspector({ job: j, actions, lowScoreThreshold, explanations, scoring, onClose, onAsk, onFullDetails }) {
    const track = j.track || classifyTrack(j.title);
    const note = j.feedback?.summary || j.why;
    const canArchive = j.fit != null && j.fit < lowScoreThreshold;
    const source = [j.src, `Added ${timeAgoLong(j.added)}`, j.by && `by ${j.by}`].filter(Boolean).join(" · ");

    return (
        <aside className="inspector" aria-label="Posting details">
            <header className="insp-head">
                <Icon name="board" size={16} />
                <h2>Posting details</h2>
                <button type="button" className="fx-btn insp-close" onClick={onClose} aria-label="Close posting details">×</button>
            </header>
            <hr className="fx-rule" />
            <button
                type="button" className={"fx-tag " + (track === "unsure" ? "hybrid" : track) + " insp-track"} onClick={() => actions.toggleTrack(j.id)}
                title="Which resume scores this job — click to switch"
            >{TRACK_LABEL[track].toUpperCase()}  /  {stageMeta(j.status).label.toUpperCase()}</button>
            <h3 className="insp-title">{j.title || "Untitled role"}</h3>
            <p className="insp-company">{j.company || "—"}</p>
            <p className="insp-loc">{j.loc || "Location not specified"}</p>
            <hr className="fx-rule" />
            <p className="insp-label">FIT SCORE</p>
            {j.fit != null ? (
                <>
                    <div className="insp-fit"><span>{j.fit}</span><small>/ 100</small></div>
                    {explanations && note && <p className="insp-note">{note}</p>}
                </>
            ) : (
                <>
                    <p className="insp-note">{explanationForUnscored(j)}</p>
                    <button type="button" className="fx-btn soft insp-wide" onClick={() => actions.scoreOne(j.id)} disabled={scoring}>
                        <Icon name="ai" spin={scoring} /> {scoring ? "Scoring…" : "Score fit"}
                    </button>
                </>
            )}
            <button type="button" className="fx-btn soft insp-wide" onClick={onAsk}><Icon name="ai" /> Ask about this role</button>
            <hr className="fx-rule" />
            <p className="insp-label">SOURCE</p>
            <p className="insp-source">{source}</p>
            {attemptCount(j) > 0 && <p className="insp-source" title="Application history">↻ {attemptCount(j)}× applied</p>}
            <div className="insp-actions">
                <label className="insp-move">
                    <span className="insp-label">MOVE TO</span>
                    <select className="fx-select" value={j.status} onChange={e => actions.setStatus(j.id, e.target.value)}>
                        {STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                </label>
                {j.url && <a className="fx-btn" href={j.url} target="_blank" rel="noopener noreferrer">Open posting ↗</a>}
                <button type="button" className="fx-btn" onClick={onFullDetails}>Full details &amp; history</button>
                {j.status === "interview" && <button type="button" className="fx-btn" onClick={() => actions.calendar(j.id)}>＋ Calendar</button>}
                {canArchive && (
                    <button type="button" className="fx-btn" onClick={() => { actions.setArchived(j.id, true); onClose(); }}>
                        <Icon name="archive" /> Archive posting
                    </button>
                )}
            </div>
            <div className="fx-spacer" />
            {canArchive && <p className="insp-foot">Jobs can be restored from <Link to="/archive">Archive</Link>.</p>}
        </aside>
    );
}

const explanationForUnscored = j => (j.notes || "").trim()
    ? "Not scored yet. Score it to see how it fits your search profile."
    : "Cannot score without job details: the posting is inaccessible. Review the original listing, or open Full details to edit it.";
