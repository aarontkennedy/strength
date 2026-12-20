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

## The list

Chips narrow the list to one kind of movement: hinge, squat and lunge, push, pull, core,
calves and feet, jumps and balance. The choice is kept while the app is open.

## Exercise pages

Under the animation: the muscles it works, how to do it, what to watch for, alternatives
(each saying why it would do, linking to its page), and the equipment needed.
