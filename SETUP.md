# Golf Tracker — Setup Instructions

Follow these steps once. After that, any future updates are just drag-and-drop.

---

## PART 1 — Firebase (your database, ~10 minutes)

### 1. Create a Firebase project
1. Go to https://console.firebase.google.com
2. Click **"Add project"**
3. Name it **golf-tracker** (or anything you like)
4. Disable Google Analytics (not needed) → **Create project**

### 2. Create a Realtime Database
1. In the left sidebar, click **Build → Realtime Database**
2. Click **"Create Database"**
3. Choose **United States** for location → Next
4. Select **"Start in test mode"** → Enable
   *(This allows both phones to read/write without login — fine for a private family app)*

### 3. Get your Firebase config
1. Click the ⚙ gear icon → **Project settings**
2. Scroll to **"Your apps"** → click the **</>** (Web) icon
3. Register the app with nickname **golf-tracker** → **Register app**
4. You'll see a code block like this — copy the whole `firebaseConfig` object:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "golf-tracker-xxxx.firebaseapp.com",
  databaseURL: "https://golf-tracker-xxxx-default-rtdb.firebaseio.com",
  projectId: "golf-tracker-xxxx",
  storageBucket: "golf-tracker-xxxx.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123:web:abc123"
};
```

### 4. Paste your config into the app
Open the file **`src/firebase.js`** and replace all the `REPLACE_WITH_YOUR_...` values with your actual values from above.

---

## PART 2 — Deploy to Vercel (~5 minutes)

### Option A: Drag and Drop (easiest, no GitHub needed)

1. Go to https://vercel.com and sign up with your Google account
2. Install Node.js from https://nodejs.org (click "LTS" version)
3. Open Terminal (Mac) or Command Prompt (Windows)
4. Navigate to your golf-tracker folder:
   ```
   cd path/to/golf-tracker
   ```
5. Run the build command:
   ```
   npm install
   npm run build
   ```
   This creates a **`dist`** folder.
6. Go back to vercel.com → **"Add New Project"**
7. Drag and drop the **`dist`** folder onto the Vercel upload area
8. Click **Deploy** — Vercel gives you a URL like `golf-tracker-abc.vercel.app`

### Option B: GitHub (recommended for future updates)

1. Create a free account at https://github.com
2. Create a new repository called `golf-tracker`
3. Upload all the project files to that repository
4. Go to https://vercel.com → **"Add New Project"** → Import from GitHub
5. Select your `golf-tracker` repo → Deploy
6. **Future updates:** whenever Claude makes changes, you update the files in GitHub and Vercel automatically redeploys — no data is affected

---

## PART 3 — Add to Home Screen on both phones

### iPhone (Safari)
1. Open the Vercel URL in **Safari** (not Chrome)
2. Tap the **Share** button (box with arrow at bottom)
3. Scroll down → **"Add to Home Screen"**
4. Name it **Golf Tracker** → Add
5. It now appears on your home screen like an app

### Android (Chrome)
1. Open the URL in **Chrome**
2. Tap the **three dots** menu → **"Add to Home screen"**
3. Tap **Add**

---

## PART 4 — Future updates from Claude

When you come back to Claude for design tweaks:
1. Claude gives you an updated `App.jsx` (and possibly other files)
2. Replace the old file(s) in your project folder
3. Run `npm run build` again
4. Re-upload the new `dist` folder to Vercel (or if using GitHub, just push the changes)
5. **Your Firebase data is completely separate and untouched** — it lives in Firebase, not in the code

---

## Real-time sync between phones

Once deployed, both phones connect to the same Firebase database.
- She enters a hole → you see it within 1-2 seconds on your phone
- You add a tournament → she sees it immediately
- No login required — both phones access the same shared data

---

## Need help?

If you get stuck on any step, come back to Claude with a screenshot or the exact error message and we can troubleshoot it together.
