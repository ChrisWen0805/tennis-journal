export const SURFACES = ["Clay", "Hard", "Grass", "Carpet", "Carpet with granulate", "Artificial grass"] as const;
export type Surface = (typeof SURFACES)[number];

export const SURFACE_COLORS: Record<Surface, string> = {
  Clay: "#c2410c",
  Hard: "#0369a1",
  Grass: "#15803d",
  Carpet: "#6d28d9",
  "Carpet with granulate": "#be185d",
  "Artificial grass": "#4d7c0f",
};

export const MATCH_TYPES = ["Friendly", "Practice set", "League", "Tournament", "Club championship"] as const;
export type MatchType = (typeof MATCH_TYPES)[number];

export const FORMATS = ["Singles", "Doubles"] as const;
export type Format = (typeof FORMATS)[number];

export const RESULTS = ["Win", "Loss", "Retired (opponent)", "Retired (me)", "Unfinished"] as const;
export type Result = (typeof RESULTS)[number];

export const CONDITIONS = ["Indoor", "Sunny", "Windy", "Hot", "Cold", "Damp / after rain", "Evening lights"] as const;
export type Condition = (typeof CONDITIONS)[number];

export const HANDEDNESS = ["Right-handed", "Left-handed", "Unknown"] as const;
export type Handedness = (typeof HANDEDNESS)[number];

export const OPPONENT_STYLES = ["Baseliner", "Big server", "Serve & volley", "Counterpuncher / pusher", "All-court", "Heavy topspin", "Slicer"] as const;
export type OpponentStyle = (typeof OPPONENT_STYLES)[number];

/** Recurring match specifics, grouped so the form reads as strengths vs. problems. */
export const STRENGTH_TAGS = [
  "Great serve",
  "Strong first-serve %",
  "Great forehand",
  "Great backhand",
  "Solid return",
  "Good net play / volleys",
  "Good movement",
  "Mentally strong",
  "Good fitness",
  "Smart tactics",
] as const;

export const WEAKNESS_TAGS = [
  "Many double faults",
  "Low first-serve %",
  "Many groundstroke errors",
  "Forehand errors",
  "Backhand errors",
  "Weak return",
  "Missed easy volleys",
  "Slow footwork",
  "Lost focus / nerves",
  "Ran out of energy",
  "Too passive",
] as const;

export const ALL_TAGS: string[] = [...STRENGTH_TAGS, ...WEAKNESS_TAGS];

export type Polarity = "good" | "bad" | "neutral";

const GOOD_PREFIX = /^\+\s*/;
const BAD_PREFIX = /^[-\u2212\u2013]\s*/;

/**
 * Preset specifics carry their own meaning. Your own specifics are stored with a
 * "+ " (went well) or "- " (went wrong) prefix; older ones without a prefix are unsorted.
 */
export function tagPolarity(tag: string): Polarity {
  if ((STRENGTH_TAGS as readonly string[]).includes(tag)) return "good";
  if ((WEAKNESS_TAGS as readonly string[]).includes(tag)) return "bad";
  if (GOOD_PREFIX.test(tag)) return "good";
  if (BAD_PREFIX.test(tag)) return "bad";
  return "neutral";
}

export function isPresetTag(tag: string) {
  return ALL_TAGS.includes(tag);
}

/** Display text without the stored "+ " / "- " prefix. */
export function tagLabel(tag: string) {
  return isPresetTag(tag) ? tag : tag.replace(GOOD_PREFIX, "").replace(BAD_PREFIX, "").trim();
}

export function makeCustomTag(label: string, polarity: "good" | "bad") {
  const clean = label.replace(/\s+/g, " ").trim();
  return `${polarity === "good" ? "+" : "-"} ${clean}`;
}

export interface Match {
  id: string;
  date: string; // yyyy-mm-dd
  opponent: string;
  partner: string; // doubles partner, empty for singles
  format: Format;
  matchType: MatchType;
  surface: Surface;
  condition: Condition;
  venue: string;
  opponentHand: Handedness;
  opponentStyle: OpponentStyle;
  score: string; // e.g. "6-4 3-6 10-7", always from my perspective
  result: Result;
  durationMin: number | null;
  myRating: number; // 1-5 self-assessment of my level
  energy: number; // 1-5 how I felt physically
  tags: string[];
  comments: string;
}

export interface SetScore {
  me: number;
  opp: number;
}

/** Parses "6-4 3-6 7-6(5)" / "6:4, 3:6" into per-set games from my perspective. */
export function parseScore(score: string): SetScore[] {
  const sets: SetScore[] = [];
  const re = /(\d{1,2})\s*[-:/]\s*(\d{1,2})/g;
  const cleaned = score.replace(/\(\d+\)/g, "");
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    sets.push({ me: Number(m[1]), opp: Number(m[2]) });
  }
  return sets;
}

export function inferResult(score: string): Result | null {
  const sets = parseScore(score);
  if (sets.length === 0) return null;
  const won = sets.filter((s) => s.me > s.opp).length;
  const lost = sets.filter((s) => s.opp > s.me).length;
  if (won > lost) return "Win";
  if (lost > won) return "Loss";
  return null;
}

export function gameTotals(score: string) {
  const sets = parseScore(score);
  return sets.reduce<{ me: number; opp: number; setsWon: number; setsLost: number }>(
    (acc, s) => ({ me: acc.me + s.me, opp: acc.opp + s.opp, setsWon: acc.setsWon + (s.me > s.opp ? 1 : 0), setsLost: acc.setsLost + (s.opp > s.me ? 1 : 0) }),
    { me: 0, opp: 0, setsWon: 0, setsLost: 0 },
  );
}

export function isWin(m: Match) {
  return m.result === "Win" || m.result === "Retired (opponent)";
}
export function isLoss(m: Match) {
  return m.result === "Loss" || m.result === "Retired (me)";
}
export function isDecided(m: Match) {
  return isWin(m) || isLoss(m);
}

export function winRate(matches: Match[]) {
  const decided = matches.filter(isDecided);
  if (decided.length === 0) return null;
  return Math.round((decided.filter(isWin).length / decided.length) * 100);
}

export function sortByDateDesc(a: Match, b: Match) {
  return b.date.localeCompare(a.date);
}

export function emptyMatch(): Omit<Match, "id"> {
  return {
    date: new Date().toISOString().slice(0, 10),
    opponent: "",
    partner: "",
    format: "Singles",
    matchType: "Friendly",
    surface: "Clay",
    condition: "Sunny",
    venue: "",
    opponentHand: "Right-handed",
    opponentStyle: "Baseliner",
    score: "",
    result: "Win",
    durationMin: null,
    myRating: 3,
    energy: 3,
    tags: [],
    comments: "",
  };
}
