# Study Time!

**Scroll your study guide.** Every term on the guide gets one short video from a real teacher or creator and a quick check, in the order the course tells it. Thirty minutes a day and you know it.

## ▶ [Open Study Time!](https://kingvon420.github.io/DoomStudy/)

Pick a deck and swipe. What it does:

- **Remembers what you know.** Each term is a square on the home screen: missed, got it, or locked in (right on three different days).
- **Brings back what you missed.** A missed check comes back a few videos later and again the next day. Ones you got right come back after 1, 3 and 7 days.
- **Counts down to the exam.** Set the exam date and it gives you a goal of new terms for each day.
- **Stops you at 30 minutes.** The session ends with what you got today and what comes back tomorrow.
- **Builds your quiz** the way your teacher tests, and drills every person against their event.
- **Shares a deck** with one link, so a whole class can use it.

## Put it on your phone as an app

If you installed it before the name change, delete the old icon and add it again to get the new name and icon.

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
| `memory.js` | What you know per term, when each comes back, and the exam date |
| `guide.js` | Adding a study guide (only works on the PC's copy) |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | What makes it install as a phone app and work on bad signal |

Videos play through YouTube and belong to their creators.
