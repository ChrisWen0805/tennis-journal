# Tennis Match Journal

Your tennis journal as a website on **GitHub Pages**, with your matches saved in
**your personal OneDrive** (`OneDrive > Apps > Tennis Match Journal > matches.json`).
It works on phone and PC, and both always show the same data.

You need about 20 minutes, once. Three steps:

1. Put the code on GitHub (gives you the website address)
2. Register the app with Microsoft (allows sign-in with your personal account)
3. Open the site, sign in, import your matches

---

## Step 1: GitHub

1. Create a free account at <https://github.com> (if you don't have one).
2. Click **+ → New repository**. Name: `tennis-journal`. Visibility: **Public**. Click **Create repository**.
3. On the new repository page, click **uploading an existing file**. Drag in **everything inside** this folder
   (`src`, `index.html`, `package.json`, …). Click **Commit changes**.
4. The folder `.github` is hidden on many computers and is often skipped by the upload. Add it by hand:
   **Add file → Create new file**, type the name `.github/workflows/deploy.yml`, paste the content of that
   file from this folder, and click **Commit changes**.
5. Go to **Settings → Pages**. Under **Build and deployment → Source**, choose **GitHub Actions**.
6. Go to the **Actions** tab. After 1–2 minutes the run "Publish to GitHub Pages" turns green.
   Your website address is `https://<your-github-name>.github.io/tennis-journal/`.
   (Opening it now shows "Almost there". That's expected until step 2 is done.)

## Step 2: Register the app with Microsoft (free)

1. Go to <https://entra.microsoft.com> and sign in with your **personal** Microsoft account
   (outlook.com / hotmail.com / live.com). Don't use your work account.
   If you're asked to create a free directory or Azure account first, do that. It costs nothing.
2. **Applications → App registrations → New registration**.
   - Name: `Tennis Match Journal`
   - Supported account types: **Personal Microsoft accounts only**
   - Redirect URI: platform **Single-page application (SPA)**, address
     `https://<your-github-name>.github.io/tennis-journal/` (with the slash at the end)
   - Click **Register**.
3. Copy the **Application (client) ID** shown on the overview page.
4. Back on GitHub, open `src/config.ts`, click the pencil icon, replace `PASTE-YOUR-CLIENT-ID-HERE`
   with the ID you copied (keep the quotes), and click **Commit changes**. The site rebuilds automatically (1–2 minutes).

The client ID isn't a secret. It only names your app. There are no passwords in this project.

## Step 3: Use it

1. Open `https://<your-github-name>.github.io/tennis-journal/` and click **Sign in with Microsoft**.
   Microsoft asks once whether the app may access **its own folder** in your OneDrive. Accept.
2. Click **Import from file** and choose `tennis-matches-export.json` (your matches so far).
3. On your phone: open the same address, sign in once, then use **Share → Add to Home Screen** (iPhone)
   or **⋮ → Add to Home screen** (Android) to get an app icon.

### Good to know
- **Your data:** only in your OneDrive, in the app's own folder. The app can't see any other files.
  **Download backup** at the bottom of the page saves a copy to your device.
- **Never upload `tennis-matches-export.json` or backups to GitHub.** The repository is public.
- **Sign-in:** you stay signed in on each device. If the browser clears its data, just sign in again.
- **Two devices at once:** if you save on the phone and the PC at the same time, the app merges the change
  onto the latest version instead of overwriting it.
- **Changing the app later:** edit the files on GitHub; every change is published automatically.

### For developers
`npm install`, `npm run dev`, `npm run build` (Vite + React + TypeScript + Tailwind).
Sign-in: OAuth 2.0 authorization code + PKCE against `login.microsoftonline.com/consumers`.
Storage: Microsoft Graph `me/drive/special/approot:/matches.json`, with eTag-guarded writes.
