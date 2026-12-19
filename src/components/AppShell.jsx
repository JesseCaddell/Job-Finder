import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { LogOut } from "lucide-react";
import Icon from "./Icon.jsx";
import { useApp } from "../context/AppContext.jsx";
import { usePrefs } from "../context/PreferencesContext.jsx";
import { initials } from "../lib/format.js";
import useMembers from "../lib/useMembers.js";
import "./shell.css";

function AccountMenu() {
    const { account, signOut } = useApp();
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return;
        const close = e => { if (!ref.current?.contains(e.target)) setOpen(false); };
        document.addEventListener("mousedown", close);
        return () => document.removeEventListener("mousedown", close);
    }, [open]);

    return (
        <div className="account" ref={ref}>
            <button type="button" className="account-btn" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="menu">
                <span className="avatar">{initials(account.name).slice(0, 1)}</span>
                <span>{account.name}</span>
            </button>
            {open && (
                <div className="account-menu" role="menu">
                    <button type="button" role="menuitem" onClick={signOut}><LogOut size={15} /> Sign out</button>
                </div>
            )}
        </div>
    );
}

const NAV = [
    { to: "/board", label: "Board", icon: "board" },
    { to: "/archive", label: "Archive", icon: "archive" },
    { to: "/settings", label: "Settings", icon: "settings" }
];

export default function AppShell() {
    const { prefs, update } = usePrefs();
    const members = useMembers().count;
    const collapsed = prefs.rememberSidebar ? prefs.sidebarCollapsed : false;
    // With "Remember sidebar state" off the sidebar opens each visit but can still be toggled.
    const [session, setSession] = useState(false);
    const hidden = prefs.rememberSidebar ? collapsed : session;
    const toggle = () => prefs.rememberSidebar ? update({ sidebarCollapsed: !prefs.sidebarCollapsed }) : setSession(s => !s);

    return (
        <div className="shell">
            <div className={"sidebar-dock" + (hidden ? " collapsed" : "")}>
                <aside className="sidebar" aria-hidden={hidden} inert={hidden ? "" : undefined}>
                    <NavLink to="/board" className="pipeline-brand">
                        <span className="pipeline-mark"><Icon name="board" size={17} /></span>
                        <span className="pipeline-name">Pipeline</span>
                    </NavLink>
                    <div className="sidebar-rule" />
                    <p className="sidebar-heading">WORKSPACE</p>
                    <nav aria-label="Workspace" style={{ display: "contents" }}>
                        {NAV.map(n => (
                            <NavLink key={n.to} to={n.to} className={({ isActive }) => "side-item" + (isActive ? " active" : "")}>
                                <Icon name={n.icon} size={16} /> {n.label}
                            </NavLink>
                        ))}
                    </nav>
                    <div className="sidebar-grow" />
                    <div className="sidebar-account">
                        <div className="sharing-status"><Icon name="people" size={14} /> {members} member{members === 1 ? "" : "s"}</div>
                        <AccountMenu />
                    </div>
                </aside>
                <button type="button" className="sidebar-toggle" onClick={toggle} aria-label={hidden ? "Show workspace sidebar" : "Hide workspace sidebar"}>
                    <Icon name="sidebar" size={18} />
                </button>
            </div>
            <main className="workspace"><Outlet /></main>
        </div>
    );
}
