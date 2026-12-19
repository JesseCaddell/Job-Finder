import { useMemo } from "react";
import { useApp } from "../context/AppContext.jsx";
import { getLocalState } from "./data.js";
import { useJobs } from "../context/JobsContext.jsx";

/* The people on this board: everyone who has added a job (feed pulls don't
   count) plus whoever is signed in. Local mode is always just the one person.
   There is no members table yet (sharing and invites are post-MVP). */
export default function useMembers() {
    const { account, sharedMode } = useApp();
    const { jobs } = useJobs();
    return useMemo(() => {
        const names = new Set();
        if (account?.name) names.add(account.name);
        if (!sharedMode) (getLocalState().members || []).forEach(m => names.add(m));
        else jobs.forEach(j => { if (j.by && !/feed|auto/i.test(j.by)) names.add(j.by); });
        const list = [...names];
        return { count: Math.max(1, list.length), names: list, current: account?.name || "" };
    }, [jobs, account, sharedMode]);
}
