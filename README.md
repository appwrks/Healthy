# Healthy — Daily Strength & Mobility Tracker

A fast, zero-backend daily workout tracker built with React, TypeScript, and Vite, pre-loaded with a 7-day strength, mobility, and conditioning program and ready for one-click deployment on Vercel.

## Features

- **Pre-loaded 7-Day Split (Mon–Sun)**: Upper Body A/B, Lower Body A/B, Mobility & Spine Decompression, Light Conditioning, and Sunday Rest/Stretching — complete with target sets, rep ranges, and form cues.
- **Fast Gym Logging**: Log weight (`kg` or `lb`), reps, hold seconds, or cardio minutes with tap steppers or direct input.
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
