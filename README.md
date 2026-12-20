# Strength

An offline phone web app for strength training. Pick a plan (runner strength, a full gym
plan with or without a spotter, or bodyweight only), and it shows your next workout with the
weight and reps for each exercise, logs your sets with a rest timer, and works out when to
add weight. A library of exercises shows each with an animation of good form (the working
muscles in red, the starting position faint behind, and the weight's path dotted), the cue
for each position, how to do it, what to watch for, and what can stand in for it. A quick
test set finds your starting weight (or, for bodyweight exercises, your level), and a history
keeps every workout.

```
npm install
npm run dev        # http://localhost:5173 (also on your phone over Wi-Fi)
npm test           # unit tests with coverage
npm run test:e2e   # iPhone (WebKit) and Android (Chromium) in Playwright
npm run check      # everything CI runs
```

`dev.html` (dev server only, never built) shows every exercise's key poses side by side:
use it when drawing one. `dev.html?x=deadlift,plank` shows just those, and `&theme=dark` the
dark colors. See [docs/DESIGN.md](docs/DESIGN.md) for how the drawings work,
[docs/TESTING.md](docs/TESTING.md) and [docs/LEGAL.md](docs/LEGAL.md).
