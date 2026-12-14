/**
 * The only setting you need to fill in: the "Application (client) ID" of your
 * app registration (see README, step 2). It is not a secret.
 */
export const CLIENT_ID = "8c9b614f-a582-4bc6-8a3a-c138230a13af";

/** Personal Microsoft accounts (outlook.com, hotmail.com, live.com …). */
export const AUTHORITY = "https://login.microsoftonline.com/consumers";

/** Only this app's own folder in your OneDrive (Apps/<app name>), nothing else. */
export const SCOPES = ["openid", "profile", "offline_access", "Files.ReadWrite.AppFolder"];

/** File inside the app folder that holds all matches. */
export const DATA_FILE = "matches.json";
