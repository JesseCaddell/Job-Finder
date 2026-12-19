import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Toggle from "../../components/Toggle.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { usePrefs } from "../../context/PreferencesContext.jsx";
import { clearChats } from "../../lib/askAi.js";
import { loadSettings } from "../../lib/data.js";
import { DEFAULT_LOCATION_KEYWORDS, DEFAULT_LOW_SCORE_THRESHOLD, DEFAULT_PROFILE, DEFAULT_TITLE_KEYWORDS } from "../../lib/defaults.js";
import { HISTORY_OPTIONS } from "../../lib/preferences.js";
import { TRACK_LABEL } from "../../lib/tracks.js";
import useMembers from "../../lib/useMembers.js";

function Row({ title, desc, children }) {
    return (
        <div className="setting-row">
            <div className="setting-text"><span className="fx-row-title">{title}</span><span className="fx-row-desc">{desc}</span></div>
            {children}
        </div>
    );
}

/* "Workspace settings": AI preferences on the left, short summaries of the
   search profile, feed and board members on the right. */
export default function WorkspaceSettings() {
    const { prefs, setAi } = usePrefs();
    const { sharedMode } = useApp();
    const members = useMembers();
    const toast = useToast();
    const [settings, setSettings] = useState(null);
    const { ai } = prefs;

    useEffect(() => { let alive = true; loadSettings().then(s => alive && setSettings(s || {})); return () => { alive = false; }; }, []);

    const versions = settings?.resume_versions || [];
    const titleKw = settings?.title_keywords?.length ? settings.title_keywords : DEFAULT_TITLE_KEYWORDS;
    const locations = settings?.location_keywords?.length ? settings.location_keywords : DEFAULT_LOCATION_KEYWORDS;
    const clear = () => {
        if (!window.confirm("Clear all saved AI chats on this device?")) return;
        clearChats();
        toast("Chat history cleared");
    };

    return (
        <>
            <div className="settings-panels">
                <div className="settings-col">
                    <section className="fx-card">
                        <h2>AI fit scoring</h2>
                        <Row title="Score new postings automatically" desc="Use the active PM or Dev resume for the matching track. After Pull feed now it still asks before scoring.">
                            <Toggle on={ai.autoScore} onChange={v => setAi({ autoScore: v })} label="Score new postings automatically" />
                        </Row>
                        <Row title="Show score explanations" desc="Display fit and gaps on each posting.">
                            <Toggle on={ai.explanations} onChange={v => setAi({ explanations: v })} label="Show score explanations" />
                        </Row>
                        <Row title="Low-score threshold" desc="Used by Feed tools. Jobs are never archived automatically.">
                            <Link to="/settings/profile" className="fx-btn threshold-link" title="Change in Search profile & resumes">
                                {settings?.low_score_threshold ?? DEFAULT_LOW_SCORE_THRESHOLD} / 100
                            </Link>
                        </Row>
                    </section>

                    <section className="fx-card">
                        <h2>AI assistant</h2>
                        <Row title="Use selected posting" desc="Include role, company, and available posting details.">
                            <Toggle on={ai.useSelectedPosting} onChange={v => setAi({ useSelectedPosting: v })} label="Use selected posting" />
                        </Row>
                        <Row title="Use search background" desc="Include career goals and experience when relevant.">
                            <Toggle on={ai.useSearchBackground} onChange={v => setAi({ useSearchBackground: v })} label="Use search background" />
                        </Row>
                        <Row title="Use resume in chat" desc="Resume content is separate from your scoring default.">
                            <Toggle on={ai.useResume} onChange={v => setAi({ useResume: v })} label="Use resume in chat" />
                        </Row>
                    </section>

                    <section className="fx-card">
                        <h2>Chat data</h2>
                        <Row title="Chat history" desc="Choose how long saved chats are kept on this device.">
                            <select className="fx-btn" value={ai.historyDays} aria-label="Chat history length" onChange={e => setAi({ historyDays: Number(e.target.value) })}>
                                {HISTORY_OPTIONS.map(o => <option key={o.days} value={o.days}>{o.label}</option>)}
                            </select>
                        </Row>
                        <button type="button" className="fx-btn fx-self-start" onClick={clear}>Clear chat history</button>
                    </section>
                </div>

                <div className="settings-col side">
                    <section className="fx-card">
                        <h2>Search profile &amp; resumes</h2>
                        <p className="fx-note">{(settings?.profile || DEFAULT_PROFILE).slice(0, 180)}{(settings?.profile || DEFAULT_PROFILE).length > 180 ? "…" : ""}</p>
                        <hr className="fx-rule" />
                        {versions.length === 0 && <p className="fx-note">No resumes uploaded yet.</p>}
                        {versions.map(v => (
                            <div className="setting-row" style={{ border: 0, paddingTop: 0 }} key={v.id}>
                                <span className="fx-row-title grow setting-text">{v.filename}</span>
                                <span className="fx-btn">{TRACK_LABEL[v.track] || "—"}</span>
                            </div>
                        ))}
                        <div className="fx-row"><Link to="/settings/profile" className="fx-btn primary">Edit profile &amp; resumes</Link><Link to="/settings/profile" className="fx-btn">Upload or paste resume</Link></div>
                    </section>

                    <section className="fx-card">
                        <h2>Feed preferences</h2>
                        <p className="fx-note">{titleKw.length} title keywords · 70+ companies and other sources</p>
                        <div className="setting-text">
                            <span className="fx-row-title">Allowed locations</span>
                            <span className="fx-row-desc" style={{ textTransform: "capitalize" }}>{locations.slice(0, 6).join(" · ")}{locations.length > 6 ? ` · +${locations.length - 6} more` : ""}</span>
                            <span className="fx-row-desc">Unrestricted remote roles are allowed.</span>
                        </div>
                        <div className="fx-row">
                            <Link to="/settings/feed/keywords" className="fx-btn">Manage title allowlist</Link>
                            <Link to="/settings/feed" className="fx-btn">All feed preferences</Link>
                        </div>
                    </section>

                    <section className="fx-card">
                        <h2>Board sharing</h2>
                        <p className="fx-note">{sharedMode ? `Shared board · ${members.count} connected account${members.count === 1 ? "" : "s"}` : "Local board · stored on this device"}</p>
                        <div className="setting-text">
                            {members.names.map(n => <span className="fx-row-desc" key={n}>{n}{n === members.current ? " · current account" : ""}</span>)}
                        </div>
                        <p className="fx-note">Inviting people to a board is not available yet.</p>
                    </section>
                </div>
            </div>
            <p className="settings-autosave">These preferences save automatically on this device.</p>
        </>
    );
}
