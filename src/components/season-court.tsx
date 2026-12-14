import { useEffect, useId, useMemo, useRef } from "react";
import { format, parseISO } from "date-fns";
import { SURFACE_COLORS, gameTotals, isLoss, isWin, type Match, type Surface } from "@/lib/tennis";


const W = 960;
const H = 280;
const PAD_X = 48;
const NET_Y = H / 2;
const MAX_DIFF = 10;

/** The season drawn on a court: each ball is a match, above the net = won, below = lost, distance = game margin. */
export function SeasonCourt({ matches, onSelect }: { matches: Match[]; onSelect: (m: Match) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  // On narrow screens the court scrolls sideways: start at the most recent matches.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [matches.length]);
  const titleId = useId();
  const descId = useId();

  const points = useMemo(() => {
    const sorted = [...matches].sort((a, b) => a.date.localeCompare(b.date));
    if (sorted.length === 0) return [];
    const t0 = parseISO(sorted[0].date).getTime();
    const t1 = parseISO(sorted[sorted.length - 1].date).getTime();
    const span = Math.max(t1 - t0, 1);
    return sorted.map((m, i) => {
      const g = gameTotals(m.score);
      const diff = g.me - g.opp;
      const dir = isWin(m) ? -1 : isLoss(m) ? 1 : 0;
      const mag = dir === 0 ? 0 : Math.max(Math.min(Math.abs(diff), MAX_DIFF), 1);
      const x = sorted.length === 1 ? W / 2 : PAD_X + ((parseISO(m.date).getTime() - t0) / span) * (W - PAD_X * 2);
      const y = NET_Y + dir * (18 + (mag / MAX_DIFF) * (NET_Y - 40));
      return { m, x, y, diff, i };
    });
  }, [matches]);

  const wins = matches.filter(isWin).length;
  const losses = matches.filter(isLoss).length;

  return (
    <figure className="m-0">
      <div ref={scroller} className="overflow-x-auto rounded-[calc(var(--radius)*1.2)]">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${titleId} ${descId}`} className="block h-auto w-full min-w-[640px]">
          <title id={titleId}>Season on court</title>
          <desc id={descId}>
            {`${matches.length} matches plotted by date. ${wins} wins above the net, ${losses} losses below; distance from the net shows the game margin. Ball colour shows the surface.`}
          </desc>
          <defs>
            <linearGradient id="court-bg" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#9a3412" />
              <stop offset="1" stopColor="#7c2d12" />
            </linearGradient>
            <pattern id="court-texture" width="6" height="6" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.6" fill="#ffffff" opacity="0.06" />
            </pattern>
          </defs>
          <rect x="0" y="0" width={W} height={H} fill="url(#court-bg)" />
          <rect x="0" y="0" width={W} height={H} fill="url(#court-texture)" />
          {/* court lines */}
          <g stroke="#fff7ed" strokeOpacity="0.85" fill="none">
            <rect x="16" y="16" width={W - 32} height={H - 32} strokeWidth="3" />
            <line x1="16" x2={W - 16} y1="44" y2="44" strokeWidth="2" />
            <line x1="16" x2={W - 16} y1={H - 44} y2={H - 44} strokeWidth="2" />
            <line x1={W / 2} x2={W / 2} y1="44" y2={H - 44} strokeWidth="2" />
          </g>
          {/* net */}
          <line x1="8" x2={W - 8} y1={NET_Y} y2={NET_Y} stroke="#fff" strokeWidth="5" />
          <line x1="8" x2={W - 8} y1={NET_Y} y2={NET_Y} stroke="#1c1917" strokeWidth="2" strokeDasharray="2 3" />
          <text x="26" y="36" fill="#fff7ed" fontSize="13" fontWeight="700" letterSpacing="1.5">WON</text>
          <text x="26" y={H - 24} fill="#fff7ed" fontSize="13" fontWeight="700" letterSpacing="1.5">LOST</text>
          {/* trail */}
          {points.length > 1 && (
            <polyline points={points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#fef3c7" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 5" />
          )}
          {points.map((p) => (
            <g
              key={p.m.id}
              role="button"
              tabIndex={0}
              aria-label={`${format(parseISO(p.m.date), "d MMM yyyy")}, ${p.m.result} against ${p.m.opponent}, ${p.m.score || "no score"}, ${p.m.surface}`}
              className="cursor-pointer outline-none [&:focus-visible>circle.ring]:opacity-100 [&:hover>circle.ring]:opacity-100"
              onClick={() => onSelect(p.m)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(p.m);
                }
              }}
            >
              <circle className="ring" cx={p.x} cy={p.y} r="19" fill="none" stroke="#fff" strokeWidth="3" opacity="0" />
              <circle cx={p.x} cy={p.y} r="13" fill="#d9f99d" stroke={SURFACE_COLORS[p.m.surface]} strokeWidth="5" />
              <path d={`M ${p.x - 9} ${p.y - 6} Q ${p.x} ${p.y} ${p.x - 9} ${p.y + 6} M ${p.x + 9} ${p.y - 6} Q ${p.x} ${p.y} ${p.x + 9} ${p.y + 6}`} stroke="#fff" strokeWidth="1.4" fill="none" />
              {(p.i === 0 || points[p.i - 1].m.date !== p.m.date) && <text x={p.x} y={p.y < NET_Y ? (p.y - 22 < 58 ? p.y + 32 : p.y - 22) : p.y + 32 > H - 50 ? p.y - 22 : p.y + 32} textAnchor="middle" fill="#fff7ed" fontSize="12" fontWeight="600">
                {format(parseISO(p.m.date), "d MMM")}
              </text>}
            </g>
          ))}
        </svg>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground">
        <span className="font-medium">Ball ring = surface:</span>
        {(Object.keys(SURFACE_COLORS) as Surface[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block size-3 rounded-full border-[3px]" style={{ borderColor: SURFACE_COLORS[s], background: "#d9f99d" }} />
            {s}
          </span>
        ))}
        <span className="text-muted-foreground">Higher above / below the net = bigger game margin.</span>
      </figcaption>
    </figure>
  );
}
