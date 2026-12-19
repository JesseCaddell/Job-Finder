import Checkbox from "../../components/Checkbox.jsx";
import { classifyTrack, TRACK_LABEL } from "../../lib/tracks.js";

/* One archived posting inside the results card. Restore and delete are done on
   the selection (or the quick links here); Details opens the full record. */
export default function ArchivedJobCard({ job: j, selected, onSelect, actions, onOpen }) {
    const track = j.track || classifyTrack(j.title);
    const note = j.feedback?.summary || j.why;

    return (
        <article className={"archived-row" + (selected ? " selected" : "")}>
            <div className="archived-head">
                <Checkbox checked={selected} onChange={onSelect} label={`Select ${j.title || "job"}`} />
                <h3>
                    {j.url
                        ? <a href={j.url} target="_blank" rel="noopener noreferrer">{j.title || "Untitled role"}</a>
                        : (j.title || "Untitled role")}
                </h3>
            </div>
            <p className="archived-meta">{[j.company || "—", j.loc || "Location not specified"].join(" · ")}</p>
            <div className="archived-tags">
                {j.fit != null && <span className="fx-tag plain">{j.fit} / 100 FIT</span>}
                <span className={"fx-tag plain " + (track === "unsure" ? "hybrid" : track)}>{TRACK_LABEL[track].toUpperCase()}</span>
                {(j.tags || []).map(t => <span className="fx-tag plain" key={t}>{t}</span>)}
            </div>
            {note && (
                <div className="why-score">
                    <strong>Why this score?</strong>
                    <p>{note}</p>
                </div>
            )}
            <div className="archived-foot">
                <span>{[j.src && j.src.toUpperCase(), `Date added: ${new Date(j.added).toLocaleDateString()}`].filter(Boolean).join(" · ")}</span>
                <span className="fx-spacer" />
                <button type="button" className="fx-link" onClick={() => actions.restoreToNew([j.id])}>Restore to New</button>
                <button type="button" className="fx-link" onClick={() => onOpen(j.id)}>Details</button>
                <button type="button" className="fx-link danger" onClick={() => actions.deleteJob(j.id)}>Delete permanently…</button>
            </div>
        </article>
    );
}
