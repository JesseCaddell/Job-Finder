import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import "./settings.css";

/* Settings frame from the Focus design: a heading and a row of tabs. The
   design draws Workspace and Board settings; Search profile & resumes and Feed
   preferences stay first-class tabs here because they hold the profile, resumes
   and feed rules that drive scoring and Pull feed. */
const TABS = [
    { to: "/settings", label: "Workspace settings", match: p => p === "/settings" },
    { to: "/settings/profile", label: "Search profile & resumes", match: p => p.startsWith("/settings/profile") },
    { to: "/settings/feed", label: "Feed preferences", match: p => p.startsWith("/settings/feed") },
    { to: "/settings/board", label: "Board settings", match: p => p.startsWith("/settings/board") }
];

const HEADINGS = [
    { match: p => p.startsWith("/settings/board"), title: "Board settings", sub: "Control which pipeline columns appear on your board." },
    { match: p => p.startsWith("/settings/profile"), title: "Search profile & resumes", sub: "Give AI the right context to find a more useful fit." },
    { match: p => p.startsWith("/settings/feed/keywords"), title: "Title allowlist", sub: "Every title keyword Pull feed now matches against. Changes save automatically." },
    { match: p => p.startsWith("/settings/feed"), title: "Feed preferences", sub: "Decide which titles and locations make it into your feed." },
    { match: () => true, title: "Settings", sub: "AI, search profile, feed, and board access" }
];

export default function SettingsLayout() {
    const path = useLocation().pathname.replace(/\/$/, "") || "/";
    const { title, sub } = HEADINGS.find(h => h.match(path));
    const board = path.startsWith("/settings/board");
    const workspace = path === "/settings";

    return (
        <div className="settings-page">
            <header className="settings-head">
                <div>
                    <h1 className="fx-title">{title}</h1>
                    <p className="fx-subtitle">{sub}</p>
                </div>
                {board && <Link to="/board" className="fx-btn primary">Back to board</Link>}
            </header>
            <nav className="settings-tabs" aria-label="Settings sections">
                {TABS.map(t => (
                    <NavLink key={t.to} to={t.to} className={() => "settings-tab" + (t.match(path) ? " active" : "")}>{t.label}</NavLink>
                ))}
            </nav>
            <div className={"settings-content" + (path.startsWith("/settings/feed") ? " settings-narrow" : "")}>
                <Outlet />
            </div>
        </div>
    );
}
