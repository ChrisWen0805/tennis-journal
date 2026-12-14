import { AUTHORITY, CLIENT_ID, SCOPES } from "@/config";

/**
 * Sign-in with a personal Microsoft account using the standard
 * Authorization Code + PKCE flow for single-page apps (no client secret).
 * Tokens stay in this browser's localStorage.
 */

const KEY = "tmj.auth";
const PKCE_KEY = "tmj.pkce";

interface Tokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // epoch ms
  name?: string;
  username?: string;
}

function redirectUri() {
  // The page itself, without query or hash, e.g. https://you.github.io/tennis-journal/
  return window.location.origin + window.location.pathname;
}

function base64Url(bytes: ArrayBuffer | Uint8Array) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  arr.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomString(len = 64) {
  return base64Url(crypto.getRandomValues(new Uint8Array(len))).slice(0, len);
}

function readTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

function writeTokens(t: Tokens | null) {
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: session-only sign-in */
  }
}

function decodeIdToken(idToken: string | undefined): { name?: string; username?: string } {
  if (!idToken) return {};
  try {
    const payload = JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return { name: payload.name, username: payload.preferred_username ?? payload.email };
  } catch {
    return {};
  }
}

async function tokenRequest(body: Record<string, string>): Promise<Tokens> {
  const res = await fetch(`${AUTHORITY}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, scope: SCOPES.join(" "), ...body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || `Sign-in failed (${res.status})`);
  }
  const prev = readTokens();
  const who = decodeIdToken(json.id_token);
  const tokens: Tokens = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? prev?.refreshToken,
    expiresAt: Date.now() + (Number(json.expires_in) || 3600) * 1000,
    name: who.name ?? prev?.name,
    username: who.username ?? prev?.username,
  };
  writeTokens(tokens);
  return tokens;
}

export function isConfigured() {
  return /^[0-9a-f-]{36}$/i.test(CLIENT_ID);
}

export function currentAccount() {
  const t = readTokens();
  return t ? { name: t.name, username: t.username } : null;
}

/** Starts sign-in by redirecting to Microsoft. */
export async function signIn() {
  const verifier = randomString(64);
  const state = randomString(24);
  const challenge = base64Url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state }));
  const url = new URL(`${AUTHORITY}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri(),
    response_mode: "query",
    scope: SCOPES.join(" "),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  window.location.assign(url.toString());
}

/** Call once on page load: finishes a sign-in if Microsoft just redirected back. */
export async function handleRedirect(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const error = params.get("error");
  if (!code && !error) return;
  const clean = () => window.history.replaceState(null, "", redirectUri() + window.location.hash);
  if (error) {
    clean();
    throw new Error(params.get("error_description") || error);
  }
  const saved = JSON.parse(sessionStorage.getItem(PKCE_KEY) || "null") as { verifier: string; state: string } | null;
  sessionStorage.removeItem(PKCE_KEY);
  clean();
  if (!saved || saved.state !== params.get("state")) throw new Error("Sign-in could not be verified. Please try again.");
  await tokenRequest({ grant_type: "authorization_code", code: code!, redirect_uri: redirectUri(), code_verifier: saved.verifier });
}

export class SignInRequired extends Error {}

/** A valid access token, refreshed when needed. Throws SignInRequired when the user must sign in again. */
export async function getAccessToken(): Promise<string> {
  const t = readTokens();
  if (!t) throw new SignInRequired("Not signed in");
  if (t.expiresAt - Date.now() > 2 * 60 * 1000) return t.accessToken;
  if (!t.refreshToken) throw new SignInRequired("Session expired");
  try {
    return (await tokenRequest({ grant_type: "refresh_token", refresh_token: t.refreshToken })).accessToken;
  } catch {
    throw new SignInRequired("Session expired");
  }
}

export function signOut() {
  writeTokens(null);
  const url = new URL(`${AUTHORITY}/oauth2/v2.0/logout`);
  url.searchParams.set("post_logout_redirect_uri", redirectUri());
  window.location.assign(url.toString());
}
