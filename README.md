# Healthy — Daily Strength & Mobility Tracker

A fast, zero-backend daily workout tracker built with React, TypeScript, and Vite, pre-loaded with a 7-day strength, mobility, and conditioning program and ready for one-click deployment on Vercel.

## Features

- **Flexible 7-Workout Rotation**: Automatically queues your next workout in sequence (`Upper Body A` → `Lower Body A` → `Mobility & Core` → `Upper Body B` → `Lower Body B` → `Light Conditioning` → `Rest & Stretching`) regardless of which calendar days you train or skip. Override today's workout anytime to move another session to today while keeping the rest of the order intact.
- **Fast Gym Logging**: Enter weights (`kg` or `lb`) and tap quick rep presets (`5`, `10`, `15`, `20`, `25`, or `Till failure`), hold seconds, or cardio minutes.
- **Previous Session Recall**: Automatically shows your last logged sets per exercise with a 1-tap **Copy Last** shortcut.
- **Built-In Rest & Hold Timer**: Auto-starts when you check off a set (configurable 60s / 90s / 120s / Off) with optional completion chime.
- **Progress & PR Tracking**: Weekly adherence overview, Personal Records (best weight, estimated 1RM, best volume), trend charts, and full session history.
- **Customizable Program & Backups**: Edit exercises/targets anytime, export to CSV or JSON, and restore from JSON backups. All data persists locally in `localStorage`.

## Local Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Deploy to Vercel

1. Push this repository to `https://github.com/appwrks/Healthy`.
2. In [Vercel](https://vercel.com), click **Add New → Project** and import `appwrks/Healthy`.
3. Keep the auto-detected **Vite** preset (`npm run build`, output directory `dist`) and click **Deploy**.
