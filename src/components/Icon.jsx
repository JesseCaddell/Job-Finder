import ai from "../assets/icons/ai.svg";
import archive from "../assets/icons/archive.svg";
import arrow from "../assets/icons/arrow.svg";
import board from "../assets/icons/board.svg";
import grip from "../assets/icons/grip.svg";
import more from "../assets/icons/more.svg";
import people from "../assets/icons/people.svg";
import plus from "../assets/icons/plus.svg";
import refresh from "../assets/icons/refresh.svg";
import search from "../assets/icons/search.svg";
import settings from "../assets/icons/settings.svg";
import sidebar from "../assets/icons/sidebar.svg";


const ICONS = { ai, archive, arrow, board, grip, more, people, plus, refresh, search, settings, sidebar };

/* The line icons from the Focus design (src/assets/icons). Drawn as a mask so
   they take the surrounding text color and follow the active color scheme. */
export default function Icon({ name, size = 15, spin = false }) {
    return <span className={"icon" + (spin ? " spin" : "")} aria-hidden="true" style={{ width: size, height: size, "--icon": `url("${ICONS[name]}")` }} />;
}
