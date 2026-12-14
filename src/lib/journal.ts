import { useCallback, useEffect, useRef, useState } from "react";
import { SignInRequired } from "@/lib/auth";
import { ConflictError, loadMatches, saveMatches } from "@/lib/storage";
import type { Match } from "@/lib/tennis";

type Status = "loading" | "ready" | "error" | "signin";

/** Loads the journal from OneDrive and saves every change back to it. */
export function useJournal() {
  const [status, setStatus] = useState<Status>("loading");
  const [matches, setMatches] = useState<Match[]>([]);
  const [saving, setSaving] = useState(false);
  const eTag = useRef<string | null>(null);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const snap = await loadMatches();
      eTag.current = snap.eTag;
      setMatches(snap.matches);
      setStatus("ready");
    } catch (e) {
      if (!(e instanceof SignInRequired)) console.error(e);
      setStatus(e instanceof SignInRequired ? "signin" : "error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Applies a change and saves it. If another device saved meanwhile, re-applies it on the latest version. */
  const change = useCallback(async (apply: (list: Match[]) => Match[]) => {
    setSaving(true);
    try {
      let base = matches;
      for (let attempt = 0; attempt < 2; attempt++) {
        const next = apply(base);
        try {
          eTag.current = await saveMatches(next, eTag.current);
          setMatches(next);
          return;
        } catch (e) {
          if (!(e instanceof ConflictError) || attempt === 1) throw e;
          const snap = await loadMatches();
          eTag.current = snap.eTag;
          base = snap.matches;
        }
      }
    } catch (e) {
      if (e instanceof SignInRequired) setStatus("signin");
      throw e;
    } finally {
      setSaving(false);
    }
  }, [matches]);

  return {
    status,
    matches,
    saving,
    reload: load,
    add: (m: Omit<Match, "id">) => change((l) => [...l, { ...m, id: crypto.randomUUID() }]),
    update: (m: Match) => change((l) => l.map((x) => (x.id === m.id ? m : x))),
    remove: (id: string) => change((l) => l.filter((x) => x.id !== id)),
    /** Adds matches from a backup/export file, skipping ones already present. */
    importMany: async (incoming: Match[]) => {
      let added = 0;
      await change((l) => {
        const ids = new Set(l.map((x) => x.id));
        const fresh = incoming.filter((m) => !ids.has(m.id));
        added = fresh.length;
        return [...l, ...fresh];
      });
      return added;
    },
  };
}
