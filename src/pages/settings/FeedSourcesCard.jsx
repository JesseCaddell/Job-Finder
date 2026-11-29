import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { loadFeedSources, removeFeedSource } from "../../lib/feedSources.js";
import { ATS_LABEL } from "../../../netlify/lib/job-link.js";

/* Companies added from the Add a job dialog. Pull feed checks each one's
   Greenhouse / Lever / Ashby board, on top of the companies set in Netlify. */
export default function FeedSourcesCard() {
    const [sources, setSources] = useState(null);

    useEffect(() => {
        let alive = true;
        loadFeedSources().then(list => { if (alive) setSources(list); });
        return () => { alive = false; };
    }, []);

    if (!sources) return null;

    return (
        <section className="card">
            <div className="card-intro">
                <h2>Companies you added</h2>
                <p>Add one from Add a job: paste a Greenhouse, Lever or Ashby posting and tick “add to my feed sources”.</p>
            </div>
            {sources.length ? (
                <div className="loc-list">
                    {sources.map(s => (
                        <span className="loc-chip" key={s.ats + s.slug}>
                            {s.name || s.slug} <small style={{ color: "var(--ink-soft)" }}>· {ATS_LABEL[s.ats] || s.ats}</small>
                            <button type="button" className="icon-btn" onClick={async () => setSources(await removeFeedSource(s))} aria-label={`Remove ${s.name || s.slug}`}>
                                <X size={14} />
                            </button>
                        </span>
                    ))}
                </div>
            ) : (
                <p className="autosave-note" style={{ margin: 0 }}>None yet. Companies set in Netlify still work as before.</p>
            )}
        </section>
    );
}
