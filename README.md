# Doomstudy

**Scroll your study guide.** Every term on the guide gets one short video and a quick check, in the order it happened. Thirty minutes of scrolling and you know it.

## ▶ [Open Doomstudy](https://kingvon420.github.io/DoomStudy/)

Pick a deck and swipe. Test mode drills every person against their event.

## Put it on your phone as an app

Open the link above on your phone, then:

- **iPhone (Safari):** tap **Share**, then **Add to Home Screen**.
- **Android (Chrome):** tap **Install the app** on the home screen (or the ⋮ menu, then **Install app**).

It gets its own icon and opens full-screen. The decks and quizzes are saved on the phone, so they still open on bad signal; the videos need internet.

## Add a new deck

A deck is one `.json` file in the **feeds** folder.

1. Open the **feeds** folder.
2. Click **Add file**, then **Upload files**.
3. Drop in the new deck **and** the new `index.json`. That file is the list of decks the home screen shows, so it replaces the old one.
4. Click **Commit changes**. The site updates within a couple of minutes.

## What's in here

| File | What it does |
|---|---|
| `feeds/` | The decks, plus `index.json`, the list of decks |
| `index.html` | The page itself |
| `app.js` | The feed: videos, quick checks, the 30-minute clock |
| `player.js` | Plays the YouTube videos |
| `test.js` | Test mode and the connect drill |
| `timeline.js` | The timeline you can jump around on |
| `guide.js` | Adding a study guide (only works on the PC's copy) |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | What makes it install as a phone app and work on bad signal |

Videos play through YouTube and belong to their creators.
