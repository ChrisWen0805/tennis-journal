import { useMemo, useRef, useState } from "react";
import { format, parseISO, subMonths } from "date-fns";
import { CalendarDays, Clock, Download, LogOut, MapPin, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { MatchFormDialog } from "@/components/match-form";
import { SeasonCourt } from "@/components/season-court";
import { OpponentsView, StatsView } from "@/components/stats-view";
import { useConfirm } from "@/hooks/use-confirm";
import { useJournal } from "@/lib/journal";
import { currentAccount, signIn, signOut } from "@/lib/auth";
import { parseJournal } from "@/lib/storage";
import { SURFACES, SURFACE_COLORS, tagLabel, tagPolarity, isWin, isLoss, parseScore, sortByDateDesc, type Match } from "@/lib/tennis";
import { cn } from "@/lib/utils";

type Period = "all" | "12m" | "3m";
const PERIODS: { value: Period; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "12m", label: "Last 12 months" },
  { value: "3m", label: "Last 3 months" },
];

const filterSelect =
  "h-10 rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-input/30";

function MatchCard({ m, onEdit, onDelete }: { m: Match; onEdit: () => void; onDelete: () => void }) {
  const sets = parseScore(m.score);
  const win = isWin(m);
  const loss = isLoss(m);
  return (
    <li id={`match-${m.id}`} className="scroll-mt-24 rounded-[var(--radius)] border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex size-12 shrink-0 flex-col items-center justify-center rounded-full text-xs font-bold text-white",
            win ? "bg-emerald-800" : loss ? "bg-rose-800" : "bg-stone-700",
          )}
          aria-hidden="true"
        >
          {win ? "WIN" : loss ? "LOSS" : "—"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="truncate text-lg font-bold">
              <span className="sr-only">{m.result} vs </span>
              {m.opponent}
              {m.partner && <span className="font-normal text-muted-foreground"> · with {m.partner}</span>}
            </h3>
            <div className="flex gap-1">
              {sets.length > 0 ? (
                sets.map((s, i) => (
                  <span key={i} className={cn("rounded-md px-2 py-0.5 font-mono text-sm font-semibold", s.me > s.opp ? "bg-primary text-primary-foreground" : "bg-muted text-foreground")}>
                    {s.me}–{s.opp}
                  </span>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">No score</span>
              )}
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {format(parseISO(m.date), "EEE d MMM yyyy")}
            </span>
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <span aria-hidden="true" className="inline-block size-2.5 rounded-full" style={{ background: SURFACE_COLORS[m.surface] }} />
              {m.surface}
            </span>
            <span>{m.format} · {m.matchType}</span>
            <span>{m.condition}</span>
            {m.venue && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden="true" />
                {m.venue}
              </span>
            )}
            {m.durationMin !== null && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" />
                {m.durationMin} min
              </span>
            )}
            {m.result !== "Win" && m.result !== "Loss" && <span className="font-medium text-foreground">{m.result}</span>}
          </div>
          {m.tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Specifics">
              {m.tags.map((t) => {
                const pol = tagPolarity(t);
                return (
                  <li
                    key={t}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                      pol === "good"
                        ? "border-emerald-700/40 text-emerald-900 dark:text-emerald-200"
                        : pol === "bad"
                          ? "border-rose-700/40 text-rose-900 dark:text-rose-200"
                          : "border-border text-foreground",
                    )}
                  >
                    <span aria-hidden="true">{pol === "good" ? "+ " : pol === "bad" ? "− " : "• "}</span>
                    <span className="sr-only">{pol === "good" ? "Went well: " : pol === "bad" ? "Went wrong: " : "Unsorted: "}</span>
                    {tagLabel(t)}
                  </li>
                );
              })}
            </ul>
          )}
          {m.comments && <p className="mt-3 text-sm whitespace-pre-line">{m.comments}</p>}
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Level {m.myRating}/5 · Energy {m.energy}/5 · vs {m.opponentStyle.toLowerCase()}, {m.opponentHand.toLowerCase()}
            </span>
            <div className="flex shrink-0 gap-1">
              <Button variant="ghost" size="icon" aria-label={`Edit match against ${m.opponent} on ${m.date}`} onClick={onEdit}>
                <Pencil className="size-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Delete match against ${m.opponent} on ${m.date}`} onClick={onDelete}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

export function HomePage() {
  const journal = useJournal();
  const { matches } = journal;
  const account = currentAccount();
  const confirm = useConfirm();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Match | null>(null);
  const [tab, setTab] = useState("matches");
  const [period, setPeriod] = useState<Period>("all");
  const [surface, setSurface] = useState<string>("all");
  const [query, setQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const opponents = useMemo(() => [...new Set(matches.map((m) => m.opponent))].sort(), [matches]);

  const filtered = useMemo(() => {
    const cutoff = period === "all" ? null : format(subMonths(new Date(), period === "12m" ? 12 : 3), "yyyy-MM-dd");
    const q = query.trim().toLowerCase();
    return matches
      .filter((m) => (cutoff ? m.date >= cutoff : true))
      .filter((m) => (surface === "all" ? true : m.surface === surface))
      .filter((m) =>
        q ? [m.opponent, m.partner, m.venue, m.comments, ...m.tags].some((v) => v.toLowerCase().includes(q)) : true,
      )
      .sort(sortByDateDesc);
  }, [matches, period, surface, query]);

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(m: Match) {
    setEditing(m);
    setFormOpen(true);
  }
  async function remove(m: Match) {
    const ok = await confirm({ title: "Delete this match?", description: `${m.opponent}, ${format(parseISO(m.date), "d MMM yyyy")}. This can't be undone.`, confirmLabel: "Delete", destructive: true });
    if (ok) {
      journal.remove(m.id).then(
        () => toast("Match deleted"),
        () => toast.error("Couldn't delete the match. Please try again."),
      );
    }
  }
  function exportBackup() {
    const blob = new Blob([JSON.stringify({ version: 1, matches }, null, 1)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tennis-matches-${format(new Date(), "yyyy-MM-dd")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importFile(file: File) {
    try {
      const incoming = parseJournal(JSON.parse(await file.text()));
      const added = await journal.importMany(incoming);
      toast(added === 0 ? "All matches in this file were already in your journal" : `${added} ${added === 1 ? "match" : "matches"} imported`);
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error && e.message.includes("tennis") ? e.message : "Couldn't import this file.");
    }
  }

  function selectFromCourt(m: Match) {
    setTab("matches");
    setQuery("");
    setSurface("all");
    setPeriod("all");
    requestAnimationFrame(() => document.getElementById(`match-${m.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Tennis Match Journal</h1>
        {journal.status === "ready" && (
          <Button onClick={openNew} className="hidden h-11 rounded-full px-5 sm:inline-flex">
            <Plus className="size-4" aria-hidden="true" />
            Log a match
          </Button>
        )}
      </header>

      <div className="mt-6">
        {journal.status === "loading" ? (
          <LoadingState rows={1} className="[&>*]:h-[280px] [&>*]:rounded-[calc(var(--radius)*1.2)]" />
        ) : journal.status === "signin" ? (
          <section className="flex flex-col items-center gap-4 rounded-[var(--radius)] border bg-card px-6 py-14 text-center">
            <h2 className="text-xl font-bold">Sign in to open your journal</h2>
            <p className="max-w-sm text-sm text-muted-foreground">Use your personal Microsoft account. Your matches are saved in your own OneDrive.</p>
            <Button className="h-11 rounded-full px-6" onClick={() => void signIn()}>
              Sign in with Microsoft
            </Button>
          </section>
        ) : journal.status === "error" ? (
          <ErrorState title="Couldn't load your matches" description="Check your connection and try again." action={<Button variant="outline" onClick={() => void journal.reload()}>Retry</Button>} />
        ) : matches.length > 0 ? (
          <SeasonCourt matches={filtered} onSelect={selectFromCourt} />
        ) : (
          <EmptyState
            title="No matches yet"
            description="Log your first match, or import your exported matches from a file."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={openNew}>Log a match</Button>
                <Button variant="outline" onClick={() => fileRef.current?.click()}>
                  Import from file
                </Button>
              </div>
            }
          />
        )}
      </div>

      {journal.status === "ready" && (
      <div className="mt-6 flex flex-wrap items-end gap-3" role="group" aria-label="Filters">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Period
          <select className={filterSelect} value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Surface
          <select className={filterSelect} value={surface} onChange={(e) => setSurface(e.target.value)}>
            <option value="all">All surfaces</option>
            {SURFACES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-sm font-medium">
          Search
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Opponent, venue, specific, comment" className="h-10 bg-card" />
        </label>
      </div>
      )}

      {journal.status === "ready" && (
      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList className="h-11 w-full rounded-full bg-card p-1 sm:w-fit">
          <TabsTrigger value="matches" className="rounded-full px-4">Matches ({filtered.length})</TabsTrigger>
          <TabsTrigger value="stats" className="rounded-full px-4">Statistics</TabsTrigger>
          <TabsTrigger value="opponents" className="rounded-full px-4">Opponents</TabsTrigger>
        </TabsList>
        <TabsContent value="matches" className="mt-4">
          {filtered.length === 0 ? (
            <EmptyState title="No matches match these filters" />
          ) : (
            <ul className="grid gap-3">
              {filtered.map((m) => (
                <MatchCard key={m.id} m={m} onEdit={() => openEdit(m)} onDelete={() => remove(m)} />
              ))}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="stats" className="mt-4">
          {filtered.length === 0 ? <EmptyState title="No matches in this selection" /> : <StatsView matches={filtered} />}
        </TabsContent>
        <TabsContent value="opponents" className="mt-4">
          {filtered.length === 0 ? <EmptyState title="No matches in this selection" /> : <OpponentsView matches={filtered} />}
        </TabsContent>
      </Tabs>
      )}

      {journal.status === "ready" && (
        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-sm">
          <span className="min-w-0 truncate text-muted-foreground">{account?.username ? `Signed in as ${account.username}` : "Signed in"}</span>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" aria-hidden="true" />
              Import
            </Button>
            <Button variant="outline" size="sm" onClick={exportBackup} disabled={matches.length === 0}>
              <Download className="size-4" aria-hidden="true" />
              Download backup
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </footer>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void importFile(f);
        }}
      />

      {/* Mobile: thumb-reachable add button */}
      {journal.status === "ready" && <Button onClick={openNew} className="fixed right-4 bottom-5 z-40 h-14 rounded-full px-6 text-base shadow-lg sm:hidden">
        <Plus className="size-5" aria-hidden="true" />
        Log a match
      </Button>}

      <MatchFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        opponents={opponents}
        saving={journal.saving}
        onSave={(draft, id) => {
          const op = id ? journal.update({ ...draft, id }) : journal.add(draft);
          op.then(
            () => {
              toast(id ? "Match updated" : "Match saved");
              setFormOpen(false);
            },
            () => toast.error("Couldn't save the match. Please try again."),
          );
        }}
      />
    </div>
  );
}
