import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon.jsx";
import FocusWindow from "../../components/FocusWindow.jsx";
import { usePrefs } from "../../context/PreferencesContext.jsx";
import { aiConfigured, AI_OFF_MSG, askAi, GENERAL_CHAT, loadChat, pruneChats, saveChat } from "../../lib/askAi.js";

/* AI assistant window. One saved thread per posting (or a general one); what
   the model sees follows the AI settings. */
export default function AiChatWindow({ job, onClose }) {
    const { prefs } = usePrefs();
    const { ai } = prefs;
    const threadId = job?.id || GENERAL_CHAT;
    const [messages, setMessages] = useState(() => { pruneChats(ai.historyDays); return loadChat(threadId, ai.historyDays); });
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const endRef = useRef(null);

    useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [messages, busy]);

    const send = async () => {
        const question = draft.trim();
        if (!question || busy) return;
        if (!aiConfigured()) { setError(AI_OFF_MSG); return; }
        const asked = [...messages, { role: "user", content: question, t: Date.now() }];
        setMessages(asked); setDraft(""); setBusy(true); setError("");
        try {
            const { answer, source } = await askAi({ question, history: messages, job, ai });
            const next = [...asked, { role: "assistant", content: answer || "I couldn't come up with an answer.", source, t: Date.now() }];
            setMessages(next); saveChat(threadId, next);
        } catch (e) {
            console.warn("Ask AI failed:", e);
            saveChat(threadId, asked);
            setError("The assistant is unavailable — deploy the ask-ai function and set ANTHROPIC_API_KEY in Netlify.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <FocusWindow title="AI assistant" subtitle="Posting context" onClose={onClose} width={440} anchor="right">
            {job && ai.useSelectedPosting
                ? <div className="chat-context">✓  {job.company || "—"} · {job.title || "Untitled role"}</div>
                : <p className="fx-note">{job ? "Posting details are switched off in AI settings." : "No posting selected — ask a general question."}</p>}
            <div className="chat-log" aria-live="polite">
                {messages.map((m, i) => m.role === "user" ? (
                    <div className="chat-user" key={i}><strong>You</strong><p>{m.content}</p></div>
                ) : (
                    <div className="chat-ai" key={i}>
                        <strong>AI assistant</strong><p>{m.content}</p>
                        {m.source && <small>{m.source}</small>}
                    </div>
                ))}
                {busy && <p className="fx-note chat-thinking"><Icon name="ai" spin /> Thinking…</p>}
                {error && <p className="fx-note err" role="alert">{error}</p>}
                <div ref={endRef} />
            </div>
            <hr className="fx-rule" />
            <div className="fx-row">
                <input
                    className="fx-input grow" value={draft} placeholder="Ask about this posting…" aria-label="Message"
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); send(); } }}
                />
                <button type="button" className="fx-btn primary" onClick={send} disabled={busy || !draft.trim()}>Send  →</button>
            </div>
            <Link to="/settings" className="fx-btn fx-self-start" onClick={onClose}>AI settings</Link>
        </FocusWindow>
    );
}
