import { useEffect } from "react";
import "./focus-window.css";

/* The small floating windows from the Focus design (Feed tools, Add job, AI
   assistant, Sort, ...). A dimmed backdrop closes it on click; Escape too. */
export default function FocusWindow({ title, subtitle, onClose, width = 440, anchor = "center", children }) {
    useEffect(() => {
        const onKey = e => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className={"fw-scrim fw-" + anchor} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <section className="fw" role="dialog" aria-modal="true" aria-label={title} style={{ width }}>
                <header className="fw-head">
                    <h2>{title}</h2>
                    <button type="button" className="fx-btn fw-close" onClick={onClose} aria-label="Close">×</button>
                </header>
                {subtitle && <p className="fw-sub">{subtitle}</p>}
                <hr className="fx-rule" />
                {children}
            </section>
        </div>
    );
}
