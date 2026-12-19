import { useState } from "react";
import { isProtectedStatus } from "../../lib/stages.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const AGE_OPTIONS = [
    { value: "any", label: "Any date added" },
    { value: "30", label: "Older than 30 days" },
    { value: "90", label: "Older than 90 days" }
];

/* Narrows the archive to a smaller set to review before deleting anything.
   "Review matching jobs" only selects them; nothing is deleted here. Jobs
   categorized past "new" are never matched. */
export default function ArchiveCleanup({ archivedJobs, onReview }) {
    const [under, setUnder] = useState("40");
    const [age, setAge] = useState("30");

    const review = () => {
        const limit = parseInt(under);
        const cutoff = age === "any" ? null : Date.now() - parseInt(age) * DAY_MS;
        const matches = archivedJobs.filter(j =>
            j.fit != null && j.fit < (isNaN(limit) ? 40 : limit) &&
            (cutoff === null || j.added < cutoff) &&
            !isProtectedStatus(j));
        onReview(matches);
    };

    return (
        <aside className="archive-side">
            <section className="fx-card">
                <h2>Archive cleanup</h2>
                <p className="fx-note">Review matches before deleting anything.</p>
                <div className="fx-field">
                    <label htmlFor="scored-under">Scored under</label>
                    <input id="scored-under" className="fx-input" type="number" min="0" max="100" value={under} onChange={e => setUnder(e.target.value)} />
                </div>
                <div className="fx-field">
                    <label htmlFor="date-added">Date added</label>
                    <select id="date-added" className="fx-input" value={age} onChange={e => setAge(e.target.value)}>
                        {AGE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                </div>
                <button type="button" className="fx-btn primary fx-self-start" onClick={review}>Review matching jobs</button>
                <p className="fx-note">Matching jobs are selected for review, not automatically deleted.</p>
            </section>

            <section className="fx-card">
                <h2>Restore or delete</h2>
                <p className="fx-note">Restore sends a posting to New. Permanent deletion removes it for both board members and requires confirmation.</p>
            </section>
        </aside>
    );
}
