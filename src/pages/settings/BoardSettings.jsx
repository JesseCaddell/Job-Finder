import { useState } from "react";
import FocusWindow from "../../components/FocusWindow.jsx";
import { usePrefs } from "../../context/PreferencesContext.jsx";
import { CUSTOM_ROLES, THEMES } from "../../lib/preferences.js";
import { STAGES } from "../../lib/stages.js";

const STAGE_DOT = { new: "var(--dev-text)", applied: "var(--pm-text)", interview: "var(--review-text)", offer: "var(--offer-text)", denied: "var(--denied-text)" };

function CheckButton({ on, onChange, children, className = "" }) {
    return (
        <button type="button" className={"bs-check " + className} aria-pressed={on} onClick={() => onChange(!on)}>
            <span className="box" aria-hidden="true">{on ? "✓" : ""}</span>{children}
        </button>
    );
}

/* "Board settings": which columns show, how cards look, and the color scheme.
   All of it is per-device (see lib/preferences.js). */
export default function BoardSettings() {
    const { prefs, update, setCardField, toggleColumn, showAllColumns, setCustomColor, resetCustom } = usePrefs();
    const [editing, setEditing] = useState(false);

    return (
        <>
            <div className="fx-row" style={{ marginBottom: 14 }}>
                <div className="grow">
                    <h2 className="fx-title" style={{ fontSize: 23, lineHeight: "32px" }}>Board layout</h2>
                    <p className="fx-subtitle">Choose which columns and details you see on the board.</p>
                </div>
                <button type="button" className="fx-btn" onClick={showAllColumns}>Show all columns</button>
            </div>

            <div className="bs-grid">
                <div className="settings-col">
                    <section className="fx-card lg">
                        <div className="setting-row" style={{ border: 0, paddingTop: 0, gap: 14 }}>
                            <div className="setting-text"><h2>Hide empty columns</h2><span className="fx-row-desc">Automatically hide a stage when it has no postings.</span></div>
                            <CheckButton on={prefs.hideEmptyColumns} onChange={v => update({ hideEmptyColumns: v })}>{prefs.hideEmptyColumns ? "On" : "Off"}</CheckButton>
                        </div>
                        <hr className="fx-rule" />
                        <p className="fx-note">Turning this off brings empty stages back, unless you’ve also hidden them individually.</p>
                    </section>
                    <section className="fx-card lg">
                        <div className="setting-text"><h2>Hide specific columns</h2><span className="fx-row-desc">Choose the stages to hide, even when they have postings.</span></div>
                        <hr className="fx-rule" />
                        <div className="bs-cols">
                            {STAGES.map(s => (
                                <div className="bs-col-row" key={s.key}>
                                    <span className="bs-dot" style={{ background: STAGE_DOT[s.key] }} />
                                    <span className="name">{s.label}</span>
                                    <CheckButton className="hide" on={prefs.hiddenColumns.includes(s.key)} onChange={() => toggleColumn(s.key)}>Hide</CheckButton>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                <div className="settings-col">
                    <section className="fx-card lg">
                        <div className="setting-row" style={{ border: 0, paddingTop: 0 }}>
                            <div className="setting-text"><h2>Remember sidebar state</h2><span className="fx-row-desc">Keep the workspace sidebar as you left it when returning to the board.</span></div>
                            <CheckButton on={prefs.rememberSidebar} onChange={v => update({ rememberSidebar: v })}>Remember</CheckButton>
                        </div>
                    </section>
                    <section className="fx-card lg">
                        <div className="setting-row" style={{ border: 0, paddingTop: 0, gap: 10 }}>
                            <div className="setting-text"><h2>Card density</h2><span className="fx-row-desc">Choose how much space each posting card uses.</span></div>
                            <div className="fx-row" style={{ gap: 6 }}>
                                {["compact", "comfortable"].map(d => (
                                    <button type="button" key={d} className="fx-btn choice" aria-pressed={prefs.density === d} onClick={() => update({ density: d })}>
                                        {d === "compact" ? "Compact" : "Comfortable"}{prefs.density === d && <span className="fx-badge">✓</span>}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <hr className="fx-rule" />
                        <div className="setting-text"><span className="density-title">Information on cards</span><span className="fx-row-desc">Job title, company, and DEV or PM tag always stay visible.</span></div>
                        <div className="fx-row" style={{ gap: 7, flexWrap: "wrap" }}>
                            {[["location", "Location"], ["fit", "Fit score"], ["source", "Source"], ["age", "Posting age"]].map(([k, label]) => (
                                <CheckButton key={k} on={prefs.cardFields[k]} onChange={v => setCardField(k, v)}>{label}</CheckButton>
                            ))}
                        </div>
                    </section>
                </div>
            </div>

            <section className="fx-card lg" style={{ marginTop: 14 }}>
                <h2 style={{ fontSize: 21, lineHeight: "29px" }}>Appearance</h2>
                <p className="fx-note">Choose a color scheme for Focus.</p>
                <div className="scheme-grid">
                    {THEMES.map(t => (
                        <button type="button" key={t.id} className="scheme" aria-pressed={prefs.theme === t.id} onClick={() => update({ theme: t.id })}>
                            <span className="top"><span>{t.label}</span>{prefs.theme === t.id && <span className="fx-badge">✓</span>}</span>
                            <span className="swatches">{t.swatches.map(c => <i key={c} style={{ background: c }} />)}</span>
                            <small>{t.note}</small>
                        </button>
                    ))}
                    <button type="button" className="scheme" aria-pressed={prefs.theme === "custom"} onClick={() => { update({ theme: "custom" }); setEditing(true); }}>
                        <span className="top"><span>Custom</span>{prefs.theme === "custom" && <span className="fx-badge">✓</span>}</span>
                        <span className="swatches">{CUSTOM_ROLES.map(r => <i key={r.key} style={{ background: prefs.custom[r.key] }} />)}</span>
                        <small>Edit five colors</small>
                    </button>
                </div>
            </section>

            {editing && (
                <FocusWindow title="Customize your theme" subtitle="Choose a swatch for each of the five colors, or click the color box to pick any color. Changes preview as you go." onClose={() => setEditing(false)} width={696}>
                    <div className="palette-preview">
                        <div className="palette-sample">
                            <div><strong>Product Manager</strong><span>Willow Education</span></div>
                            <span className="fit">42 / 100</span>
                        </div>
                        <span className="fx-btn primary">Add job</span>
                    </div>
                    {CUSTOM_ROLES.map(r => (
                        <div className="palette-role" key={r.key}>
                            <div className="info"><strong>{r.label}</strong><span>{r.hint}</span></div>
                            <div className="palette-options">
                                {r.options.map(([name, hex]) => (
                                    <button type="button" key={hex} className="palette-option" aria-label={`Set ${r.label.toLowerCase()} to ${name}`} aria-pressed={prefs.custom[r.key].toLowerCase() === hex} onClick={() => setCustomColor(r.key, hex)}>
                                        <i style={{ background: hex }} /><span>{name}</span>
                                    </button>
                                ))}
                            </div>
                            <label className="palette-current" title="Pick any color">
                                <input type="color" value={prefs.custom[r.key]} aria-label={`${r.label} color`} onChange={e => setCustomColor(r.key, e.target.value)} />
                                <span>{prefs.custom[r.key].toUpperCase()}</span>
                            </label>
                        </div>
                    ))}
                    <hr className="fx-rule" />
                    <div className="fx-row">
                        <p className="fx-note grow">Only your Custom palette changes.</p>
                        <button type="button" className="fx-btn lg" onClick={resetCustom}>Reset colors</button>
                        <button type="button" className="fx-btn lg primary" onClick={() => setEditing(false)}>Done</button>
                    </div>
                </FocusWindow>
            )}
        </>
    );
}
