# Wasel - changes

## New: "One-minute random topic" (دقيقة كلام)
- 108 topics (ar/en/fr), 3 levels, 6 categories. A topic never comes back before all others in the level were drawn.
- 10 s optional think time, 60 s timer with 10-40-10 hints, live mic level, silent-mic warning.
- Recording stays on the device only (IndexedDB). Play, download, delete. Never uploaded.
- Optional daily habit: a take of 20 s+ ticks it (+15 XP). Works without recording too.
- Files: SpeakingModal.tsx, data/speakingTopics.ts, utils/{topicPicker,recordingStore,voiceRecorder}.ts

## Fixes
- Streak: one grace day per calendar week (was only the last 7 days); no more 91-day cap.
- Pausing a habit no longer rewrites past days (Habit.pauses).
- Sync: cloud no longer overwrites unsynced local edits or guest progress (merge); sign-out uploads first, then clears the device.
- Sync: dailyNotes/sleepLogs trimmed to the 400 entries the rules allow; sync doc is replaced, not merged.
- Removed public/assets/aistudio/* and wasel-app.zip from the published build. Absolute og:image.
