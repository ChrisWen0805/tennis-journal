import { DATA_FILE } from "@/config";
import { getAccessToken } from "@/lib/auth";
import type { Match } from "@/lib/tennis";

/**
 * All matches live in ONE JSON file in the app's own OneDrive folder
 * (OneDrive > Apps > <app name> > matches.json). Writes use the file's eTag so
 * two devices can't silently overwrite each other.
 */

const GRAPH = "https://graph.microsoft.com/v1.0";
const ITEM = `${GRAPH}/me/drive/special/approot:/${DATA_FILE}`;

export interface JournalFile {
  version: 1;
  matches: Match[];
}

export interface Snapshot {
  matches: Match[];
  eTag: string | null; // null = file does not exist yet
}

export class ConflictError extends Error {}

async function graph(url: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  return fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
}

function isMatch(x: unknown): x is Match {
  const m = x as Match;
  return !!m && typeof m.id === "string" && typeof m.date === "string" && typeof m.opponent === "string" && Array.isArray(m.tags);
}

export function parseJournal(json: unknown): Match[] {
  const list = Array.isArray(json) ? json : (json as JournalFile)?.matches;
  if (!Array.isArray(list)) throw new Error("This file doesn't contain tennis matches.");
  return list.filter(isMatch);
}

export async function loadMatches(): Promise<Snapshot> {
  const meta = await graph(ITEM);
  if (meta.status === 404) return { matches: [], eTag: null };
  if (!meta.ok) throw new Error(`Couldn't open your journal in OneDrive (${meta.status}).`);
  const item = await meta.json();
  const res = await graph(`${ITEM}:/content`);
  if (!res.ok) throw new Error(`Couldn't read your journal from OneDrive (${res.status}).`);
  const text = await res.text();
  return { matches: text.trim() ? parseJournal(JSON.parse(text)) : [], eTag: item.eTag ?? null };
}

export async function saveMatches(matches: Match[], eTag: string | null): Promise<string> {
  const body: JournalFile = { version: 1, matches };
  const res = await graph(`${ITEM}:/content`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(eTag ? { "If-Match": eTag } : { "If-None-Match": "*" }) },
    body: JSON.stringify(body, null, 1),
  });
  if (res.status === 412 || res.status === 409) throw new ConflictError("Changed on another device");
  if (!res.ok) throw new Error(`Couldn't save to OneDrive (${res.status}).`);
  const item = await res.json();
  return item.eTag;
}
