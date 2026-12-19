import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useJobs } from "../../context/JobsContext.jsx";
import { usePrefs } from "../../context/PreferencesContext.jsx";
import { feedAvailable, feedSummary, NO_FEED_MSG, pullFeed } from "../../lib/feed.js";
import { filterJobs } from "../../lib/jobsView.js";
import { STAGES, stageMeta } from "../../lib/stages.js";
import AddEditJobModal from "./AddEditJobModal.jsx";
import AiChatWindow from "./AiChatWindow.jsx";
import DetailsModal from "./DetailsModal.jsx";
import FeedToolsWindow from "./FeedToolsWindow.jsx";
import PostingCard from "./PostingCard.jsx";
import PostingDialog from "./PostingDialog.jsx";
import useJobActions from "./useJobActions.js";
import "./board.css";

// The board's sort choices (Sort postings window). They order the cards in each column.
const BOARD_SORTS = [
    { value: "added", label: "Newest added" },
    { value: "fit", label: "Highest fit score" },
    { value: "title", label: "Job title A–Z" }
];
const STAGE_COUNT_COLOR = { new: "var(--dev-text)", applied: "var(--pm-text)", interview: "var(--review-text)", offer: "var(--offer-text)", denied: "var(--denied-text)" };

export default function Board() {
    const { jobs, setJobs, loaded, lowScoreThreshold } = useJobs();
    const { prefs } = usePrefs();
    const toast = useToast();
    const actions = useJobActions();

    const [filter, setFilter] = useState({ track: null, q: "", sort: "added" });
    const [selectedId, setSelectedId] = useState(null);
    const [windowName, setWindowName] = useState(null);    // "add" | "tools" | "sort" | "ai"
    const [chatJobId, setChatJobId] = useState(null);
    const [editing, setEditing] = useState(null);
    const [detailId, setDetailId] = useState(null);
    const [pulling, setPulling] = useState(false);
    const [drag, setDrag] = useState({ id: null, over: null });
    const [moved, setMoved] = useState(null);              // { id, from, to } for the Undo notice
    const [justDropped, setJustDropped] = useState(null);
    const movedTimer = useRef(null);
    const scoreAfterPull = useRef(false);
    useEffect(() => () => clearTimeout(movedTimer.current), []);

    // Auto-scoring waits for the pulled jobs to land in state (it still asks before spending AI calls).
    useEffect(() => {
        if (scoreAfterPull.current && !pulling) { scoreAfterPull.current = false; actions.scoreAllUnscored(); }
    }, [jobs, pulling]);   // eslint-disable-line react-hooks/exhaustive-deps

    const patch = p => setFilter(f => ({ ...f, ...p }));
    const active = useMemo(() => jobs.filter(j => !j.archived), [jobs]);
    const selected = selectedId ? active.find(j => j.id === selectedId) : null;
    useEffect(() => { if (selectedId && !selected) setSelectedId(null); }, [selectedId, selected]);

    const totals = useMemo(() => {
        const c = Object.fromEntries(STAGES.map(s => [s.key, 0]));
        active.forEach(j => { c[j.status] = (c[j.status] || 0) + 1; });
        return c;
    }, [active]);

    const columns = useMemo(() => STAGES
        .filter(s => !prefs.hiddenColumns.includes(s.key))
        .filter(s => !prefs.hideEmptyColumns || totals[s.key] > 0 || drag.id)
        .map(s => ({ ...s, list: filterJobs(jobs, { stage: s.key, track: filter.track, q: filter.q, sort: filter.sort }) })),
    [jobs, prefs.hiddenColumns, prefs.hideEmptyColumns, totals, filter, drag.id]);

    const pull = async () => {
        if (!(await feedAvailable())) { toast(NO_FEED_MSG); return; }
        setPulling(true); toast("Pulling feed…");
        try {
            const result = await pullFeed(jobs);
            setJobs(result.jobs);
            toast(feedSummary(result));
            if (prefs.ai.autoScore) scoreAfterPull.current = true;   // runs once the new jobs are rendered
        } catch (e) {
            console.warn(e);
            toast("Couldn't reach the feed endpoint");
        }
        setPulling(false);
    };

    const moveJob = async (id, to) => {
        const j = jobs.find(x => x.id === id);
        if (!j || j.status === to) return;
        const from = j.status;
        await actions.setStatus(id, to, { silent: true });
        clearTimeout(movedTimer.current);
        setMoved({ id, from, to });
        setJustDropped(to);
        movedTimer.current = setTimeout(() => { setMoved(null); setJustDropped(null); }, 8000);
    };
    const undoMove = async () => {
        if (!moved) return;
        const { id, from } = moved;
        clearTimeout(movedTimer.current);
        setMoved(null); setJustDropped(null);
        await actions.setStatus(id, from, { silent: true });
        toast(`Moved back to ${stageMeta(from).label}`);
    };

    const endDrag = () => setDrag({ id: null, over: null });
    const dropOn = key => e => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain") || drag.id; endDrag(); if (id) moveJob(id, key); };

    if (!loaded) return null;

    const newShown = filterJobs(jobs, { stage: "new", track: filter.track, q: filter.q }).length;
    const chatJob = chatJobId ? active.find(j => j.id === chatJobId) : null;
    const sortLabel = BOARD_SORTS.find(o => o.value === filter.sort).label;
    const closeWindow = () => setWindowName(null);
    const noColumns = columns.length === 0;

    return (
        <div className="board-page">
            <div className="board-main">
                <header className="board-header">
                    <div className="board-title">
                        <h1 className="fx-title board-h1">Job board</h1>
                        <p className="fx-subtitle">{active.length} job{active.length === 1 ? "" : "s"} across {STAGES.length - prefs.hiddenColumns.length} stage{STAGES.length - prefs.hiddenColumns.length === 1 ? "" : "s"}</p>
                    </div>
                    <button type="button" className="fx-btn lg" onClick={pull} disabled={pulling}>
                        <Icon name="refresh" spin={pulling} /> {pulling ? "Pulling…" : "Pull feed now"}
                    </button>
                    <button type="button" className="fx-btn lg primary" onClick={() => setWindowName("add")}>
                        <Icon name="plus" /> Add job
                    </button>
                </header>

                <div className="board-filters">
                    <label className="board-search">
                        <Icon name="search" size={16} />
                        <input value={filter.q} onChange={e => patch({ q: e.target.value })} placeholder="Search title, company, location…" aria-label="Search postings" />
                    </label>
                    <button type="button" className={"fx-btn lg" + (!filter.track ? " on" : "")} aria-pressed={!filter.track} onClick={() => patch({ track: null })}>All tags</button>
                    <button type="button" className={"fx-btn lg" + (filter.track === "dev" ? " on" : "")} aria-pressed={filter.track === "dev"} onClick={() => patch({ track: filter.track === "dev" ? null : "dev" })}>DEV</button>
                    <button type="button" className={"fx-btn lg" + (filter.track === "pm" ? " on" : "")} aria-pressed={filter.track === "pm"} onClick={() => patch({ track: filter.track === "pm" ? null : "pm" })}>PM</button>
                    <div className="sort-anchor">
                        <button type="button" className="fx-btn lg" aria-haspopup="dialog" aria-expanded={windowName === "sort"} onClick={() => setWindowName(w => w === "sort" ? null : "sort")}>
                            Sort: {sortLabel} <span className="sort-caret">▾</span>
                        </button>
                        {windowName === "sort" && <SortMenu value={filter.sort} onPick={v => { patch({ sort: v }); closeWindow(); }} onClose={closeWindow} />}
                    </div>
                </div>

                <div className="pipeline-actions">
                    <div className="pipeline-heading">
                        <h2>Pipeline</h2>
                        <p className="fx-note">Click a posting for details. Drag to move it.</p>
                    </div>
                    {moved && (
                        <div className="moved-note" role="status">
                            Moved to {stageMeta(moved.to).label} · <button type="button" onClick={undoMove}>Undo</button>
                        </div>
                    )}
                    <button type="button" className="fx-btn lg soft" onClick={actions.scoreAllUnscored}>
                        {actions.scoreAll ? <><Icon name="ai" spin /> Stop ({actions.scoreAll.i}/{actions.scoreAll.n})</> : <><Icon name="ai" /> Score all</>}
                    </button>
                    <button type="button" className="fx-btn lg" onClick={() => setWindowName("tools")}><Icon name="more" /> Feed tools</button>
                    <Link to="/settings/board" className="fx-btn lg">Board settings</Link>
                    <button type="button" className="fx-btn lg soft" onClick={() => { setChatJobId(selectedId); setWindowName("ai"); }}><Icon name="ai" /> Ask AI</button>
                </div>

                {noColumns ? (
                    <div className="pipeline-columns empty-columns">
                        <h3>No columns to show</h3>
                        <p className="fx-note">Show all columns to bring your pipeline back.</p>
                        <ShowAllButton />
                    </div>
                ) : (
                    <div className="pipeline-columns">
                        {columns.map(s => {
                            const over = drag.id && drag.over === s.key;
                            return (
                                <section
                                    key={s.key} aria-label={`${s.label} column`}
                                    className={"stage-column" + (over || justDropped === s.key ? " target" : "")}
                                    onDragOver={e => { if (!drag.id) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (drag.over !== s.key) setDrag(d => ({ ...d, over: s.key })); }}
                                    onDrop={dropOn(s.key)}
                                >
                                    <div className="stage-heading">
                                        <span className="stage-dot" style={{ background: STAGE_COUNT_COLOR[s.key] }} />
                                        <span className="stage-label">{s.label}</span>
                                        <span className="stage-count" style={{ color: STAGE_COUNT_COLOR[s.key] }}>{totals[s.key]}</span>
                                    </div>
                                    <div className="posting-stack">
                                        {over && drag.id && jobs.find(j => j.id === drag.id)?.status !== s.key && (
                                            <div className="drop-target">
                                                <div className="drop-here"><Icon name="arrow" size={14} /> Drop here</div>
                                                <p>{totals[s.key]} job{totals[s.key] === 1 ? "" : "s"} in {s.label}</p>
                                            </div>
                                        )}
                                        {s.list.map(j => (
                                            <PostingCard
                                                key={j.id} job={j} selected={selectedId === j.id} scoring={actions.scoringId === j.id} fields={prefs.cardFields}
                                                onOpen={setSelectedId}
                                                onDragStart={id => setTimeout(() => setDrag({ id, over: null }), 0)}
                                                onDragEnd={endDrag}
                                            />
                                        ))}
                                        {s.list.length === 0 && !over && (
                                            <p className="stage-empty">{totals[s.key] ? "No matching postings" : "No postings"}</p>
                                        )}
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                )}

                <p className="board-status">Showing {newShown} of {totals.new} new job{totals.new === 1 ? "" : "s"}</p>
            </div>

            {selected && (
                <PostingDialog
                    job={selected} actions={actions} lowScoreThreshold={lowScoreThreshold} explanations={prefs.ai.explanations}
                    scoring={actions.scoringId === selected.id}
                    onClose={() => setSelectedId(null)}
                    onAsk={() => { setChatJobId(selected.id); setWindowName("ai"); setSelectedId(null); }}
                    onFullDetails={() => { setDetailId(selected.id); setSelectedId(null); }}
                />
            )}

            {windowName === "add" && <AddEditJobModal onClose={closeWindow} />}
            {windowName === "tools" && <FeedToolsWindow actions={actions} lowScoreThreshold={lowScoreThreshold} onClose={closeWindow} />}
            {windowName === "ai" && <AiChatWindow job={chatJob} onClose={closeWindow} />}
            {editing && <AddEditJobModal job={editing} onClose={() => setEditing(null)} />}
            {detailId && <DetailsModal jobId={detailId} actions={actions} onEdit={setEditing} onClose={() => setDetailId(null)} />}
        </div>
    );
}

function ShowAllButton() {
    const { showAllColumns } = usePrefs();
    return <button type="button" className="fx-btn lg" onClick={showAllColumns}>Show all columns</button>;
}

/* "Sort postings" popover under the Sort button. */
function SortMenu({ value, onPick, onClose }) {
    useEffect(() => {
        const onKey = e => { if (e.key === "Escape") onClose(); };
        const onDown = e => { if (!e.target.closest(".sort-menu, .sort-anchor")) onClose(); };
        document.addEventListener("keydown", onKey);
        document.addEventListener("mousedown", onDown);
        return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
    }, [onClose]);
    return (
        <div className="sort-menu" role="dialog" aria-label="Sort postings">
            <div className="fx-row">
                <div className="grow"><h3>Sort postings</h3><p className="fx-note">Sort cards within each column.</p></div>
                <button type="button" className="fx-btn" onClick={onClose} aria-label="Close sort menu">×</button>
            </div>
            <hr className="fx-rule" />
            {BOARD_SORTS.map(o => (
                <button type="button" key={o.value} className="sort-option" aria-pressed={value === o.value} onClick={() => onPick(o.value)}>
                    <span>{o.label}</span>{value === o.value && <span className="fx-badge">✓</span>}
                </button>
            ))}
        </div>
    );
}
