import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  CONDITIONS,
  FORMATS,
  HANDEDNESS,
  MATCH_TYPES,
  OPPONENT_STYLES,
  RESULTS,
  SURFACES,
  STRENGTH_TAGS,
  WEAKNESS_TAGS,
  isPresetTag,
  makeCustomTag,
  tagLabel,
  tagPolarity,
  emptyMatch,
  inferResult,
  parseScore,
  type Match,
} from "@/lib/tennis";

type Draft = Omit<Match, "id">;

const selectClass =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-input/30";

function Field({ label, htmlFor, children, className }: { label: string; htmlFor: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function SelectField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly T[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id}>
      <select id={id} className={selectClass} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Field>
  );
}

function RatingField({ label, value, onChange, low, high }: { label: string; value: number; onChange: (n: number) => void; low: string; high: string }) {
  const id = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5" aria-describedby={id}>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            aria-label={`${label}: ${n} of 5`}
            onClick={() => onChange(n)}
            className={cn(
              "size-10 rounded-full border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              value >= n ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-accent",
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <p id={id} className="text-xs text-muted-foreground">
        1 = {low} · 5 = {high}
      </p>
    </fieldset>
  );
}

function TagPicker({
  title,
  tags,
  selected,
  onToggle,
  tone,
  onAddCustom,
}: {
  title: string;
  tags: readonly string[];
  selected: string[];
  onToggle: (t: string) => void;
  tone: "good" | "bad";
  onAddCustom: (label: string) => void;
}) {
  const inputId = useId();
  const [text, setText] = useState("");
  const customs = selected.filter((t) => !isPresetTag(t) && tagPolarity(t) === tone);
  const onClass = tone === "good" ? "border-emerald-800 bg-emerald-800 text-white" : "border-rose-800 bg-rose-800 text-white";
  function add() {
    const label = text.replace(/\s+/g, " ").trim();
    if (label) onAddCustom(label);
    setText("");
  }
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {tags.map((t) => {
          const on = selected.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(t)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                on ? onClass : "border-border bg-card text-foreground hover:bg-accent",
              )}
            >
              {t}
            </button>
          );
        })}
        {customs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onToggle(t)}
            aria-label={`Remove ${tagLabel(t)}`}
            className={cn("rounded-full border px-3 py-1.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", onClass)}
          >
            {tagLabel(t)} <span aria-hidden="true">×</span>
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          {tone === "good" ? "Add your own thing that went well" : "Add your own thing that went wrong"}
        </label>
        <Input
          id={inputId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={tone === "good" ? "Your own, e.g. Good drop shots" : "Your own, e.g. Too many short balls"}
          className="h-10"
        />
        <Button type="button" variant="outline" className="h-10 shrink-0" onClick={add} disabled={!text.trim()}>
          Add
        </Button>
      </div>
    </fieldset>
  );
}

export function MatchFormDialog({
  open,
  onOpenChange,
  initial,
  opponents,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: Match | null;
  opponents: string[];
  saving: boolean;
  onSave: (draft: Draft, id?: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(emptyMatch());
  const [resultTouched, setResultTouched] = useState(false);
  const ids = { date: useId(), opp: useId(), partner: useId(), venue: useId(), score: useId(), dur: useId(), comments: useId(), list: useId() };

  useEffect(() => {
    if (open) {
      if (initial) {
        const { id: _id, ...rest } = initial;
        void _id;
        setDraft(rest);
        setResultTouched(true);
      } else {
        setDraft(emptyMatch());
        setResultTouched(false);
      }
    }
  }, [open, initial]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const sets = useMemo(() => parseScore(draft.score), [draft.score]);
  const unsortedTags = draft.tags.filter((t) => tagPolarity(t) === "neutral");

  function onScoreChange(v: string) {
    setDraft((d) => {
      const inferred = inferResult(v);
      return { ...d, score: v, result: !resultTouched && inferred ? inferred : d.result };
    });
  }

  function toggleTag(t: string) {
    setDraft((d) => ({ ...d, tags: d.tags.includes(t) ? d.tags.filter((x) => x !== t) : [...d.tags, t] }));
  }

  function addCustom(label: string, polarity: "good" | "bad") {
    const t = makeCustomTag(label, polarity);
    setDraft((d) => (d.tags.includes(t) ? d : { ...d, tags: [...d.tags, t] }));
  }

  function sortTag(t: string, polarity: "good" | "bad") {
    const next = makeCustomTag(t, polarity);
    setDraft((d) => ({ ...d, tags: d.tags.map((x) => (x === t ? next : x)).filter((x, i, a) => a.indexOf(x) === i) }));
  }

  const valid = draft.opponent.trim().length > 0 && draft.date.length === 10;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit match" : "Log a match"}</DialogTitle>
          <DialogDescription>Enter the score from your point of view, e.g. 6-4 3-6 10-8.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            onSave({ ...draft, opponent: draft.opponent.trim(), partner: draft.format === "Doubles" ? draft.partner.trim() : "" }, initial?.id);
          }}
        >
          <section className="grid gap-4 sm:grid-cols-2" aria-label="Match basics">
            <Field label="Date" htmlFor={ids.date}>
              <Input id={ids.date} type="date" required value={draft.date} onChange={(e) => set("date", e.target.value)} className="h-10" />
            </Field>
            <Field label="Opponent(s)" htmlFor={ids.opp}>
              <Input id={ids.opp} required list={ids.list} value={draft.opponent} onChange={(e) => set("opponent", e.target.value)} placeholder="Name" className="h-10" autoComplete="off" />
              <datalist id={ids.list}>
                {opponents.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            </Field>
            <SelectField label="Format" value={draft.format} options={FORMATS} onChange={(v) => set("format", v)} />
            {draft.format === "Doubles" ? (
              <Field label="My partner" htmlFor={ids.partner}>
                <Input id={ids.partner} value={draft.partner} onChange={(e) => set("partner", e.target.value)} className="h-10" />
              </Field>
            ) : (
              <SelectField label="Match type" value={draft.matchType} options={MATCH_TYPES} onChange={(v) => set("matchType", v)} />
            )}
            {draft.format === "Doubles" && <SelectField label="Match type" value={draft.matchType} options={MATCH_TYPES} onChange={(v) => set("matchType", v)} />}
          </section>

          <section className="grid gap-4 sm:grid-cols-2" aria-label="Score and result">
            <Field label="Score" htmlFor={ids.score}>
              <Input id={ids.score} value={draft.score} onChange={(e) => onScoreChange(e.target.value)} placeholder="6-4 3-6 10-8" inputMode="text" className="h-10 font-mono" />
              {sets.length > 0 && (
                <div className="flex gap-1.5 pt-1" aria-label="Parsed sets">
                  {sets.map((s, i) => (
                    <span key={i} className={cn("rounded-md px-2 py-0.5 font-mono text-xs font-semibold", s.me > s.opp ? "bg-emerald-800 text-white" : s.me < s.opp ? "bg-rose-800 text-white" : "bg-muted text-foreground")}>
                      {s.me}–{s.opp}
                    </span>
                  ))}
                </div>
              )}
            </Field>
            <SelectField
              label="Result"
              value={draft.result}
              options={RESULTS}
              onChange={(v) => {
                setResultTouched(true);
                set("result", v);
              }}
            />
            <Field label="Duration (minutes)" htmlFor={ids.dur}>
              <Input id={ids.dur} type="number" min={0} max={600} inputMode="numeric" value={draft.durationMin ?? ""} onChange={(e) => set("durationMin", e.target.value === "" ? null : Number(e.target.value))} className="h-10" />
            </Field>
          </section>

          <section className="grid gap-4 sm:grid-cols-2" aria-label="Conditions">
            <SelectField label="Surface" value={draft.surface} options={SURFACES} onChange={(v) => set("surface", v)} />
            <SelectField label="Conditions" value={draft.condition} options={CONDITIONS} onChange={(v) => set("condition", v)} />
            <Field label="Venue / club" htmlFor={ids.venue} className="sm:col-span-2">
              <Input id={ids.venue} value={draft.venue} onChange={(e) => set("venue", e.target.value)} className="h-10" />
            </Field>
            <SelectField label="Opponent plays" value={draft.opponentHand} options={HANDEDNESS} onChange={(v) => set("opponentHand", v)} />
            <SelectField label="Opponent style" value={draft.opponentStyle} options={OPPONENT_STYLES} onChange={(v) => set("opponentStyle", v)} />
          </section>

          <section className="grid gap-4 sm:grid-cols-2" aria-label="How I played">
            <RatingField label="My level today" value={draft.myRating} onChange={(n) => set("myRating", n)} low="poor" high="excellent" />
            <RatingField label="Energy / fitness" value={draft.energy} onChange={(n) => set("energy", n)} low="exhausted" high="fresh" />
          </section>

          <section className="grid gap-5" aria-label="Game specifics">
            <TagPicker title="What went well" tags={STRENGTH_TAGS} selected={draft.tags} onToggle={toggleTag} tone="good" onAddCustom={(l) => addCustom(l, "good")} />
            <TagPicker title="What went wrong" tags={WEAKNESS_TAGS} selected={draft.tags} onToggle={toggleTag} tone="bad" onAddCustom={(l) => addCustom(l, "bad")} />
            {unsortedTags.length > 0 && (
              <fieldset className="grid gap-2 rounded-[var(--radius)] border border-dashed p-3">
                <legend className="px-1 text-sm font-medium">Not yet sorted</legend>
                <ul className="grid gap-2">
                  {unsortedTags.map((t) => (
                    <li key={t} className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 text-sm">{t}</span>
                      <Button type="button" size="sm" variant="outline" onClick={() => sortTag(t, "good")} aria-label={`Mark "${t}" as went well`}>
                        + Went well
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => sortTag(t, "bad")} aria-label={`Mark "${t}" as went wrong`}>
                        − Went wrong
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => toggleTag(t)} aria-label={`Remove "${t}"`}>
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
          </section>

          <Field label="Comments" htmlFor={ids.comments}>
            <Textarea id={ids.comments} rows={4} value={draft.comments} onChange={(e) => set("comments", e.target.value)} placeholder="Tactics, key moments, what to practise next…" />
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid || saving}>
              {saving ? "Saving…" : initial ? "Save changes" : "Save match"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
