import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import Checkbox from "../../components/Checkbox.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useJobs } from "../../context/JobsContext.jsx";
import { filterJobs, SORT_OPTIONS, topTags } from "../../lib/jobsView.js";
import AddEditJobModal from "../board/AddEditJobModal.jsx";
import DetailsModal from "../board/DetailsModal.jsx";
import useJobActions from "../board/useJobActions.js";
import ArchiveCleanup from "./ArchiveCleanup.jsx";
import ArchivedJobCard from "./ArchivedJobCard.jsx";
import "../board/board.css";
import "./archive.css";

const DAY_MS = 24 * 60 * 60 * 1000;
const AGE_FILTERS = [
    { value: "all", label: "Date added: All time" },
    { value: "recent", label: "Added in the last 30 days" },
    { value: "30", label: "Older than 30 days" },
    { value: "90", label: "Older than 90 days" }
];
const FIT_FILTERS = [
    { value: "any", label: "Fit score: Any" },
    { value: "unscored", label: "Unscored" },
    { value: "lt40", label: "Under 40" },
    { value: "40-59", label: "40–59" },
    { value: "60+", label: "60 and up" }
];

const matchesAge = (j, age) => {
    if (age === "all") return true;
    if (age === "recent") return j.added >= Date.now() - 30 * DAY_MS;
    return j.added < Date.now() - parseInt(age) * DAY_MS;
};
const matchesFit = (j, fit) => {
    switch (fit) {
        case "unscored": return j.fit == null;
        case "lt40": return j.fit != null && j.fit < 40;
        case "40-59": return j.fit != null && j.fit >= 40 && j.fit < 60;
        case "60+": return j.fit != null && j.fit >= 60;
        default: return true;
    }
};

function FilterSelect({ value, onChange, options, label }) {
    return (
        <select className="fx-btn lg archive-select" value={value} onChange={e => onChange(e.target.value)} aria-label={label}>
            {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
    );
}

const FRESH_FILTER = { q: "", sort: "added", tagFilter: "all", age: "all", fit: "any" };

export default function Archive() {
    const { jobs, loaded } = useJobs();
    const toast = useToast();
    const actions = useJobActions();

    const [filter, setFilter] = useState(FRESH_FILTER);
    const [selected, setSelected] = useState(() => new Set());
    const [editing, setEditing] = useState(null);
    const [detailId, setDetailId] = useState(null);
    const patch = p => setFilter(f => ({ ...f, ...p }));

    const archived = useMemo(() => jobs.filter(j => j.archived), [jobs]);
    const tagOptions = useMemo(() => [
        { value: "all", label: "All tags" },
        { value: "track:dev", label: "DEV" },
        { value: "track:pm", label: "PM" },
        ...topTags(archived).map(t => ({ value: "tag:" + t.tag, label: t.tag }))
    ], [archived]);

    const list = useMemo(() => {
        const [kind, value] = filter.tagFilter.split(":");
        return filterJobs(jobs, {
            archived: true, q: filter.q, sort: filter.sort,
            track: kind === "track" ? value : null, tag: kind === "tag" ? value : null
        }).filter(j => matchesAge(j, filter.age) && matchesFit(j, filter.fit));
    }, [jobs, filter]);

    const filtered = filter.q || filter.tagFilter !== "all" || filter.age !== "all" || filter.fit !== "any";
    const visibleSelected = list.filter(j => selected.has(j.id));
    const allSelected = list.length > 0 && visibleSelected.length === list.length;
    const toggleAll = on => setSelected(on ? new Set(list.map(j => j.id)) : new Set());
    const toggleOne = (id, on) => setSelected(prev => { const n = new Set(prev); on ? n.add(id) : n.delete(id); return n; });

    // Select the cleanup matches and clear the filters so they are all in view.
    const review = matches => {
        setFilter(FRESH_FILTER);
        setSelected(new Set(matches.map(j => j.id)));
        toast(matches.length
            ? `Selected ${matches.length} job${matches.length === 1 ? "" : "s"} for review — nothing is deleted yet`
            : "No archived jobs match those settings");
    };

    const restoreSelected = async () => { await actions.restoreToNew([...selected]); setSelected(new Set()); };
    const deleteSelected = async () => { if (await actions.deleteArchived([...selected])) setSelected(new Set()); };

    if (!loaded) return null;

    const count = archived.length;

    return (
        <div className="archive-page">
            <header className="archive-header">
                <div>
                    <h1 className="fx-title">Archive</h1>
                    <p className="fx-subtitle">{count} archived job{count === 1 ? "" : "s"}</p>
                </div>
                <Link to="/board" className="fx-btn lg">Back to board</Link>
            </header>

            <div className="archive-panels">
                <div className="archive-results">
                    <div className="archive-filters">
                        <label className="board-search archive-search">
                            <Search size={16} />
                            <input
                                value={filter.q} onChange={e => patch({ q: e.target.value })}
                                placeholder="Search by title, company, location…" aria-label="Search archived jobs"
                            />
                        </label>
                        <FilterSelect value={filter.sort} onChange={sort => patch({ sort })} options={SORT_OPTIONS} label="Sort archived jobs" />
                        <FilterSelect value={filter.tagFilter} onChange={tagFilter => patch({ tagFilter })} options={tagOptions} label="Filter by tag" />
                        <FilterSelect value={filter.age} onChange={age => patch({ age })} options={AGE_FILTERS} label="Filter by date added" />
                        <FilterSelect value={filter.fit} onChange={fit => patch({ fit })} options={FIT_FILTERS} label="Filter by fit score" />
                    </div>

                    <section className="fx-card archive-card-list">
                        <h2>{list.length} matching posting{list.length === 1 ? "" : "s"}</h2>
                        <div className="bulk-actions" role="toolbar" aria-label="Selected archived jobs">
                            <Checkbox checked={allSelected} onChange={toggleAll} label="Select all archived jobs" />
                            <span className="bulk-count">{selected.size ? `${selected.size} selected` : "Select all"}</span>
                            <span className="fx-spacer" />
                            <button type="button" className="fx-btn soft" onClick={restoreSelected} disabled={!selected.size}>Restore to New</button>
                            <button type="button" className="fx-btn" onClick={deleteSelected} disabled={!selected.size}>Delete selected…</button>
                        </div>
                        <hr className="fx-rule" />

                        {list.length ? list.map(j => (
                            <ArchivedJobCard
                                key={j.id} job={j} actions={actions}
                                selected={selected.has(j.id)} onSelect={on => toggleOne(j.id, on)} onOpen={setDetailId}
                            />
                        )) : (
                            <div className="archive-empty">
                                <h3>{count ? "No matches." : "Nothing archived."}</h3>
                                <p className="fx-note">{count ? "No archived jobs match these filters." : "Jobs you remove from the board land here."}</p>
                            </div>
                        )}

                        {filtered && (
                            <div className="result-summary">
                                <span>{list.length} of {count} archived job{count === 1 ? "" : "s"}</span>
                                <button type="button" className="fx-link" onClick={() => setFilter(FRESH_FILTER)}>Clear search</button>
                            </div>
                        )}
                    </section>
                </div>

                <ArchiveCleanup archivedJobs={archived} onReview={review} />
            </div>

            {editing && <AddEditJobModal job={editing} onClose={() => setEditing(null)} />}
            {detailId && <DetailsModal jobId={detailId} actions={actions} onEdit={setEditing} onClose={() => setDetailId(null)} />}
        </div>
    );
}
