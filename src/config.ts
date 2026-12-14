/**
 * The only setting you need to fill in: the "Application (client) ID" of your
 * app registration (see README, step 2). It is not a secret.
 */
export const CLIENT_ID = "PASTE-YOUR-CLIENT-ID-HERE";

/** Personal Microsoft accounts (outlook.com, hotmail.com, live.com …). */
export const AUTHORITY = "https://login.microsoftonline.com/consumers";

/** Only this app's own folder in your OneDrive (Apps/<app name>), nothing else. */
export const SCOPES = ["openid", "profile", "offline_access", "Files.ReadWrite.AppFolder"];

/** File inside the app folder that holds all matches. */
export const DATA_FILE = "matches.json";
