import { useState } from "react";
import FocusWindow from "../../components/FocusWindow.jsx";
import Icon from "../../components/Icon.jsx";
import Toggle from "../../components/Toggle.jsx";

/* Feed tools window: AI scoring and cleanup for New postings. Cleanup is
   choose → review the matches → archive; it never deletes. */
export default function FeedToolsWindow({ actions, lowScoreThreshold, onClose }) {
    const [rules, setRules] = useState({ low: false, senior: false, old: false });
    const [keyword, setKeyword] = useState("");
    const [matches, setMatches] = useState(null);   // null until "Review matches"
    const set = k => on => { setRules(r => ({ ...r, [k]: on })); setMatches(null); };

    const review = () => {
        const found = actions.cleanupMatches({ ...rules, keyword });
        setMatches(found);
    };
    const archive = async () => {
        await actions.archiveMany(matches.map(j => j.id));
        setMatches(null);
        setRules({ low: false, senior: false, old: false });
        setKeyword("");
    };
    const nothingChosen = !rules.low && !rules.senior && !rules.old && !keyword.trim();

    return (
        <FocusWindow title="Feed tools" subtitle="Manage scoring and cleanup for New postings." onClose={onClose} width={398}>
            <section className="fx-card">
                <h3>AI scoring</h3>
                <button type="button" className="fx-btn soft fx-self-start" onClick={actions.scoreAllUnscored}>
                    {actions.scoreAll ? <><Icon name="ai" spin /> Stop ({actions.scoreAll.i}/{actions.scoreAll.n})</> : "Score all new jobs"}
                </button>
                <button type="button" className="fx-btn fx-self-start" onClick={actions.clearNewScores}>Clear scores on New</button>
                <button type="button" className="fx-link" onClick={actions.restoreScores}>Restore scores from history</button>
            </section>

            <section className="fx-card">
                <h3>Cleanup</h3>
                <p className="fx-note">Review matches before moving postings to Archive.</p>
                <div className="fx-row"><span className="fx-row-title grow">Low scores (under {lowScoreThreshold})</span><Toggle on={rules.low} onChange={set("low")} label="Low scores" /></div>
                <div className="fx-row"><span className="fx-row-title grow">Senior roles</span><Toggle on={rules.senior} onChange={set("senior")} label="Senior roles" /></div>
                <div className="fx-row"><span className="fx-row-title grow">Postings 30+ days old</span><Toggle on={rules.old} onChange={set("old")} label="Postings 30 or more days old" /></div>
                <div className="fx-field">
                    <label htmlFor="cleanup-keyword">Title keyword</label>
                    <input
                        id="cleanup-keyword" className="fx-input" value={keyword} placeholder="Enter a keyword"
                        onChange={e => { setKeyword(e.target.value); setMatches(null); }}
                        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); review(); } }}
                    />
                    <small className="fx-note">Separate several keywords with commas.</small>
                </div>
                {matches === null ? (
                    <button type="button" className="fx-btn primary fx-self-start" onClick={review} disabled={nothingChosen}>Review matches</button>
                ) : matches.length === 0 ? (
                    <p className="fx-note">No New postings match these rules.</p>
                ) : (
                    <div className="fx-review">
                        <p className="fx-row-title">{matches.length} posting{matches.length === 1 ? "" : "s"} will move to Archive</p>
                        <ul>
                            {matches.slice(0, 8).map(j => <li key={j.id}>{j.title || "Untitled role"} · {j.company || "—"}</li>)}
                            {matches.length > 8 && <li>…and {matches.length - 8} more</li>}
                        </ul>
                        <div className="fx-row">
                            <button type="button" className="fx-btn primary" onClick={archive}>Archive {matches.length}</button>
                            <button type="button" className="fx-btn" onClick={() => setMatches(null)}>Cancel</button>
                        </div>
                    </div>
                )}
                <p className="fx-note">Cleanup moves jobs to Archive; it never permanently deletes them.</p>
            </section>
        </FocusWindow>
    );
}
