import Icon from "../../components/Icon.jsx";
import { timeAgo } from "../../lib/format.js";
import { needsReview } from "../../lib/jobsView.js";
import { classifyTrack, TRACK_LABEL } from "../../lib/tracks.js";

/* A posting on the kanban board. The whole card opens the inspector and can be
   dragged to another column. `fields` are the optional lines from Board
   settings; title, company and the DEV/PM tag always show. */
export default function PostingCard({ job: j, selected, scoring, fields, onOpen, onDragStart, onDragEnd }) {
    const track = j.track || classifyTrack(j.title);
    const review = needsReview(j);
    const open = () => onOpen(j.id);

    return (
        <article
            className={"posting-card" + (selected ? " selected" : "")}
            draggable role="button" tabIndex={0} aria-pressed={selected}
            aria-label={`${j.title || "Untitled role"} at ${j.company || "unknown company"}`}
            onClick={open}
            onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
            onDragStart={e => { e.dataTransfer.setData("text/plain", j.id); e.dataTransfer.effectAllowed = "move"; onDragStart(j.id); }}
            onDragEnd={onDragEnd}
        >
            <div className="pc-controls">
                <span className="pc-grip" title="Drag to move"><Icon name="grip" size={15} /></span>
                {scoring && <span title="Scoring…"><Icon name="ai" size={13} spin /></span>}
                <span className="pc-company">{j.company || "—"}</span>
                {j.by && <span className="pc-by" title="Added by">by {j.by}</span>}
            </div>
            <h3 className="pc-title">{j.title || "Untitled role"}</h3>
            {fields.location && <p className="pc-meta">{j.loc || "Location not specified"}</p>}
            <div className="pc-tags">
                <span className={"fx-tag " + (track === "unsure" ? "hybrid" : track)}>{TRACK_LABEL[track].toUpperCase()}</span>
                {fields.fit && (j.fit != null
                    ? <span className="fx-tag fit">{j.fit} / 100</span>
                    : review
                        ? <span className="fx-tag review">Needs review</span>
                        : <span className="fx-tag unsure">Not scored</span>)}
            </div>
            {fields.source && j.src && <p className="pc-meta">{j.src}</p>}
            {fields.age && <p className="pc-meta">Added {timeAgo(j.added)}</p>}
        </article>
    );
}
