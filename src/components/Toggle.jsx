/* The "✓ On" / "○ Off" button the Focus design uses for settings. */
export default function Toggle({ on, onChange, label }) {
    return (
        <button type="button" className="fx-btn fx-toggle" aria-pressed={on} aria-label={label} onClick={() => onChange(!on)}>
            {on ? "✓  On" : "○  Off"}
        </button>
    );
}
