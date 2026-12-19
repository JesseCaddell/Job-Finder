import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import "./settings.css";

/* Settings frame from the Focus design: a heading, a Workspace / Board tab
   pair, and the page below. The search profile, feed and keyword pages sit
   under "Workspace settings" and are reached from its summary cards. */
export default function SettingsLayout() {
    const board = useLocation().pathname.startsWith("/settings/board");
    const workspaceIndex = useLocation().pathname.replace(/\/$/, "") === "/settings";

    return (
        <div className="settings-page">
            <header className="settings-head">
                <div>
                    <h1 className="fx-title">{board ? "Board settings" : "Settings"}</h1>
                    <p className="fx-subtitle">{board ? "Control which pipeline columns appear on your board." : "AI, search profile, feed, and board access"}</p>
                </div>
                {board
                    ? <Link to="/board" className="fx-btn primary">Back to board</Link>
                    : !workspaceIndex && <Link to="/settings" className="fx-btn">Back to workspace settings</Link>}
            </header>
            <nav className="settings-tabs" aria-label="Settings sections">
                <NavLink to="/settings" end={false} className={() => "settings-tab" + (board ? "" : " active")}>Workspace settings</NavLink>
                <NavLink to="/settings/board" className={({ isActive }) => "settings-tab" + (isActive ? " active" : "")}>Board settings</NavLink>
            </nav>
            <div className={"settings-content" + (board || workspaceIndex ? "" : " page-centered")}>
                <Outlet />
            </div>
        </div>
    );
}
