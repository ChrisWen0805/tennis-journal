import { useMemo, type ReactNode } from "react";
import { format, parseISO } from "date-fns";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SURFACES, gameTotals, isDecided, isLoss, isWin, tagLabel, tagPolarity, winRate, type Match } from "@/lib/tennis";

function ChartPanel({ title, summary, chart, table }: { title: string; summary: string; chart: ReactNode; table: ReactNode }) {
  return (
    <section className="rounded-[var(--radius)] border bg-card p-4 sm:p-5" aria-label={title}>
      <h3 className="text-base font-bold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{summary}</p>
      <div className="mt-4">{chart}</div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer rounded font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Show data table</summary>
        <div className="mt-2 overflow-x-auto">{table}</div>
      </details>
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold tabular-nums sm:text-3xl">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

const surfaceConfig = { winRate: { label: "Win rate %", color: "var(--chart-1)" } } satisfies ChartConfig;
const trendConfig = {
  rolling: { label: "Win rate (last 5) %", color: "var(--chart-1)" },
  rating: { label: "My level (×20)", color: "var(--chart-2)" },
} satisfies ChartConfig;
const tagConfig = {
  wins: { label: "In wins", color: "var(--chart-3)" },
  losses: { label: "In losses", color: "var(--chart-5)" },
} satisfies ChartConfig;

export function StatsView({ matches }: { matches: Match[] }) {
  const s = useMemo(() => {
    const sorted = [...matches].sort((a, b) => a.date.localeCompare(b.date));
    const decided = sorted.filter(isDecided);
    const wins = decided.filter(isWin).length;
    const losses = decided.filter(isLoss).length;
    const totals = sorted.reduce(
      (acc, m) => {
        const g = gameTotals(m.score);
        return { me: acc.me + g.me, opp: acc.opp + g.opp, sw: acc.sw + g.setsWon, sl: acc.sl + g.setsLost };
      },
      { me: 0, opp: 0, sw: 0, sl: 0 },
    );
    // current streak
    let streak = "–";
    if (decided.length) {
      const last = decided[decided.length - 1];
      const w = isWin(last);
      let n = 0;
      for (let i = decided.length - 1; i >= 0 && isWin(decided[i]) === w; i--) n++;
      streak = `${n} ${w ? (n === 1 ? "win" : "wins") : n === 1 ? "loss" : "losses"}`;
    }
    const bySurface = SURFACES.map((surface) => {
      const ms = sorted.filter((m) => m.surface === surface);
      const d = ms.filter(isDecided);
      return { surface, played: ms.length, wins: d.filter(isWin).length, losses: d.filter(isLoss).length, winRate: winRate(ms) ?? 0 };
    }).filter((r) => r.played > 0);
    const trend = decided.map((m, i) => {
      const window = decided.slice(Math.max(0, i - 4), i + 1);
      return {
        label: format(parseISO(m.date), "d MMM"),
        date: m.date,
        opponent: m.opponent,
        rolling: Math.round((window.filter(isWin).length / window.length) * 100),
        rating: m.myRating * 20,
        myRating: m.myRating,
      };
    });
    const tagMap = new Map<string, { wins: number; losses: number }>();
    for (const m of decided) {
      for (const t of m.tags) {
        const e = tagMap.get(t) ?? { wins: 0, losses: 0 };
        if (isWin(m)) e.wins++;
        else e.losses++;
        tagMap.set(t, e);
      }
    }
    const tags = [...tagMap.entries()]
      .map(([tag, v]) => {
        const pol = tagPolarity(tag);
        const label = `${pol === "good" ? "+ " : pol === "bad" ? "− " : ""}${tagLabel(tag)}`;
        return { tag, label, short: label.length > 26 ? `${label.slice(0, 25)}…` : label, ...v, total: v.wins + v.losses };
      })
      .sort((a, b) => b.total - a.total || a.tag.localeCompare(b.tag))
      .slice(0, 10);
    const avgRating = sorted.length ? sorted.reduce((a, m) => a + m.myRating, 0) / sorted.length : 0;
    return { sorted, wins, losses, totals, streak, bySurface, trend, tags, avgRating };
  }, [matches]);

  const best = [...s.bySurface].sort((a, b) => b.winRate - a.winRate)[0];
  const topWeak = s.tags.filter((t) => tagPolarity(t.tag) === "bad").sort((a, b) => b.losses - a.losses)[0];
  const gamePct = s.totals.me + s.totals.opp > 0 ? Math.round((s.totals.me / (s.totals.me + s.totals.opp)) * 100) : null;
  const rate = winRate(matches);

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-4 rounded-[var(--radius)] border bg-card p-4 sm:grid-cols-4 sm:p-5">
        <Stat label="Win rate" value={rate === null ? "–" : `${rate}%`} sub={`${s.wins} W · ${s.losses} L`} />
        <Stat label="Sets" value={`${s.totals.sw}–${s.totals.sl}`} sub="won–lost" />
        <Stat label="Games won" value={gamePct === null ? "–" : `${gamePct}%`} sub={`${s.totals.me} of ${s.totals.me + s.totals.opp}`} />
        <Stat label="Current streak" value={s.streak} sub={`Avg level ${s.avgRating.toFixed(1)} / 5`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartPanel
          title="Form over time"
          summary={
            s.trend.length
              ? `Rolling win rate over your last 5 decided matches is ${s.trend[s.trend.length - 1].rolling}%, shown with your self-rated level.`
              : "No decided matches yet."
          }
          chart={
            <ChartContainer config={trendConfig} className="aspect-auto h-60 w-full">
              <LineChart data={s.trend} margin={{ left: 0, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis domain={[0, 100]} width={32} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="rolling" stroke="var(--color-rolling)" strokeWidth={3} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="rating" stroke="var(--color-rating)" strokeWidth={2} strokeDasharray="5 4" dot={false} />
              </LineChart>
            </ChartContainer>
          }
          table={
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Opponent</TableHead>
                  <TableHead className="text-right">Win rate (last 5)</TableHead>
                  <TableHead className="text-right">My level</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.trend.map((r) => (
                  <TableRow key={r.date + r.opponent}>
                    <TableCell>{r.label}</TableCell>
                    <TableCell>{r.opponent}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.rolling}%</TableCell>
                    <TableCell className="text-right tabular-nums">{r.myRating}/5</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          }
        />

        <ChartPanel
          title="Win rate by surface"
          summary={best ? `Best surface so far: ${best.surface} (${best.winRate}% from ${best.played} ${best.played === 1 ? "match" : "matches"}).` : "No matches yet."}
          chart={
            <ChartContainer config={surfaceConfig} className="aspect-auto h-60 w-full">
              <BarChart data={s.bySurface} margin={{ left: 0, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="surface" tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} width={32} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="winRate" fill="var(--color-winRate)" radius={8} />
              </BarChart>
            </ChartContainer>
          }
          table={
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Surface</TableHead>
                  <TableHead className="text-right">Played</TableHead>
                  <TableHead className="text-right">W–L</TableHead>
                  <TableHead className="text-right">Win rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.bySurface.map((r) => (
                  <TableRow key={r.surface}>
                    <TableCell>{r.surface}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.played}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.wins}–{r.losses}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.winRate}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          }
        />
      </div>

      <ChartPanel
        title="Recurring specifics"
        summary={
          topWeak
            ? `“${tagLabel(topWeak.tag)}” shows up most often in your losses (${topWeak.losses} ${topWeak.losses === 1 ? "time" : "times"}). Bars show how often each specific appeared in wins vs. losses.`
            : "Tag your matches with specifics to see which ones come up in wins and losses."
        }
        chart={
          <ChartContainer config={tagConfig} className="aspect-auto w-full" style={{ height: Math.max(180, s.tags.length * 34 + 40) }}>
            <BarChart data={s.tags} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="short" width={170} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="wins" stackId="a" fill="var(--color-wins)" />
              <Bar dataKey="losses" stackId="a" fill="var(--color-losses)" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ChartContainer>
        }
        table={
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Specific</TableHead>
                <TableHead className="text-right">In wins</TableHead>
                <TableHead className="text-right">In losses</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.tags.map((r) => (
                <TableRow key={r.tag}>
                  <TableCell>{r.label}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.wins}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.losses}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        }
      />
    </div>
  );
}

export function OpponentsView({ matches }: { matches: Match[] }) {
  const rows = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of matches) map.set(m.opponent, [...(map.get(m.opponent) ?? []), m]);
    return [...map.entries()]
      .map(([opponent, ms]) => {
        const sorted = [...ms].sort((a, b) => b.date.localeCompare(a.date));
        const last = sorted[0];
        return {
          opponent,
          played: ms.length,
          wins: ms.filter(isWin).length,
          losses: ms.filter(isLoss).length,
          rate: winRate(ms),
          last,
          style: last.opponentStyle,
          hand: last.opponentHand,
        };
      })
      .sort((a, b) => b.played - a.played || a.opponent.localeCompare(b.opponent));
  }, [matches]);

  return (
    <section className="rounded-[var(--radius)] border bg-card p-2 sm:p-4" aria-label="Head-to-head">
      <h3 className="px-2 pt-2 text-base font-bold">Head-to-head</h3>
      <div className="mt-2 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Opponent</TableHead>
              <TableHead className="text-right">W–L</TableHead>
              <TableHead className="text-right">Win rate</TableHead>
              <TableHead>Plays</TableHead>
              <TableHead>Last match</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.opponent}>
                <TableCell className="font-medium">{r.opponent}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.wins}–{r.losses}
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.rate === null ? "–" : `${r.rate}%`}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {r.style}, {r.hand === "Left-handed" ? "lefty" : r.hand === "Right-handed" ? "righty" : "hand unknown"}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {format(parseISO(r.last.date), "d MMM yyyy")} · {r.last.result} {r.last.score}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
