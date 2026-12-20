# Design

The same look as the games app and Knots & Compass: flat colors, light and dark following
the phone, text no smaller than 18px, buttons at least 44px tall, no emoji.
`src/design.test.ts` checks the sizes.

## The drawings

Each exercise is a flat figure seen from the side (`src/figure.ts`), facing right when
standing. Lying on its back, its head is to the left, so its front works out the same way.
A key pose gives only the hip, the torso's lean, the feet and, where they hold something, the
hands; knees and elbows come from two-bone inverse kinematics, so feet stay planted and
hands stay on the bar. Left-out parts are filled in before blending (the far foot beside the
near one, hands hanging), so poses move smoothly into each other.

The muscles doing the work are red, the helpers a paler red. The full drawing adds the
starting position, faint, and the dotted path of the weight (or the hip or shoulder, for
bodyweight exercises). Every frame has the same shape (`VIEW`; `OVERHEAD` for arms or jumps
above the head) so pages don't jump.

The two foot exercises use a close-up (`src/foot.ts`): the arch lifting, and the toes
curling down to grip.

`src/exercises.test.ts` checks every pose: feet and hands within reach, nothing through the
floor, everything inside its frame.

## Watching

The animation plays on a loop when a page opens. Back and Next pause and move to the
previous or next position (backward or forward in time); the count and the cue for that
position show under the buttons. Normal speed or Slow is remembered. With the phone set to
reduce motion nothing moves smoothly: the page opens paused, and the positions change in
place, a few seconds apart while playing.

## Tabs

Two tabs along the bottom: **Workout** (the plans, or your next workout) and **Exercises**
(the library). Settings and About go back to whichever tab you came from; an exercise's page
goes back to the page that linked to it.

## Plans

Plans live in `src/plans.ts`: phases of a few weeks, each with workouts done in turn (A, B,
A...) a set number of times a week. Each slot is an exercise, its sets, a rep (or seconds)
range and the rest between sets. A slot marked `bw` is done with bodyweight only.

Starting a plan asks how it moves on: **by workouts done** (the next workout is the first not
ticked off) or **by calendar weeks** (the next is the first not done in this week or later;
earlier ones show as missed). `minutesOf` estimates how long a workout takes, to the nearest
5 minutes (5 to warm up, about 3 s a rep or the hold, the rests, warm-up sets for barbell and
leg press lifts, and moving between exercises). It's shown on the plan cards and pages, the
next workout and the workout itself, to help find time for it. The plan's workout list has a checkbox for each workout, the
way to find your place again if the data is lost; there's no backup.

## Workouts and adding weight

Each exercise of the workout has its target, a weight stepper (or typed weight), a reps or
seconds stepper, a button per set and, once all sets are done, *How did it feel?* (Easy, Just
right, Too hard, Form broke). Tapping a set logs it at the stepper's count and starts the rest
timer, a bar along the bottom that survives looking at an exercise and coming back.

Finishing applies double progression (`progress()` in `src/progress.ts`): at the top of the
range on every set without *Too hard*, add a step (10 lb / 5 kg for legs and machines,
5 lb / 2.5 kg for upper-body barbell lifts, the next dumbbell) and go back to the bottom of
the range; otherwise aim for one more rep. Two misses in a row (*Too hard*, or short of the
range), or *Form broke* once, takes about 10% off. Bodyweight exercises climb the `LADDERS`
(incline push-up, push-up, decline push-up...) instead. A phase marked `hold` adds nothing.

Each workout asks *Where are you training today?* (on the Workout tab and at the top of the
workout; the last answer is kept): **Gym, with a spotter or safety bars**, **Gym, on my own**
(the default) or **Home**. A workout without a lift that needs a spotter offers just Gym or
Home, and one that home wouldn't change (the bodyweight plan, usually) doesn't ask. Changing
the answer mid-workout changes only exercises with no sets logged. Home days are marked in
History.

`resolve()` in `src/progress.ts` picks what you do for each slot given `Where`: the
equipment missing (at the gym, what Settings lists as missing; at home, everything not
ticked under *Equipment at home*), whether there's a spotter (never at home) and the
versions you've moved to. If you can't do the plan's exercise, it tries, in order: its
alternatives; it or an alternative with bodyweight only, if that's a ladder exercise (so
split squats without dumbbells, but not bodyweight dumbbell rows); then the alternatives'
alternatives. The lifts that can pin you if a rep fails (`SPOTTED`: back squat and bench
press) count as unavailable without a spotter, so on your own they become leg press and
dumbbell bench press. A weighted exercise done with bodyweight aims for more reps (at least
8–15), and an exercise held for time swapped in for counted reps gets 30–45 seconds. Each
exercise keeps its own weight, so a home day's goblet squats don't change your back squat;
a swapped-in ladder exercise remembers its harder version under its own id (`key`). A plan's
page shows what each lift needing a spotter becomes without one. The full gym plan replaced two earlier ones (`barbell` and
`gym-solo`); `RENAMED` moves anyone on them to it, keeping their place. Weights are in lb or kg; switching converts saved weights.

## Finding where to start

An exercise with no saved weight offers **Find your starting weight** in the workout: a warm-up
set, then one set of as many good reps as you can, stopping about 2 short. From that weight and
those reps, `startWeight()` takes Epley's estimate of a one-rep max (counting the 2 reps left)
and works back to a weight for the bottom of the slot's range with 2 to spare, rounded down.
Under 3 or over 15 reps it adds a caution. A bodyweight exercise with nothing saved offers
**Find your level**: well short of the range moves to the easier version, 5 or more past the
top moves to the harder one (to test again), otherwise it sets the reps to aim for.

## History

Every finished workout, newest first (`#/history`), with each exercise's sets, weight and
rating; and on each exercise's page, the last five times you did it. Clearing takes two taps.

Everything is in one `localStorage` record, `strength:data` (`src/store.ts`).

## The list

Chips narrow the list to one kind of movement: hinge, squat and lunge, push, pull, core,
calves and feet, jumps and balance. The choice is kept while the app is open.

## Exercise pages

Under the animation: the muscles it works, how to do it, what to watch for, alternatives
(each saying why it would do, linking to its page), and the equipment needed.
