// The About page: what the app is, how to install it, safety, privacy, and copyright.
// Keep it in step with LICENSE, docs/LEGAL.md and public/THIRD_PARTY_NOTICES.txt.

/** Copyright holder, as named in LICENSE. */
export const OWNER = 'aarontkennedy';
export const YEAR = 2026;
export const FEEDBACK_EMAIL = 'aarontkennedy@gmail.com';

const NOTICES_URL = 'THIRD_PARTY_NOTICES.txt';

const html = `
  <p>Strength training plans for different goals and equipment, with an animation of each exercise
  showing good form and the muscles it works, made by ${OWNER}. No ads, no accounts and no tracking.
  After your first visit, it works without an internet connection, so it’s there in the gym.</p>

  <h2>Made with AI: check it</h2>
  <p>The training plans, exercise instructions, starting weights and rules for adding weight in
  this app were written with the help of AI. They follow common, well-established training
  practice, but they haven’t been reviewed by a coach, physical therapist or doctor.</p>
  <p>Take them with a grain of salt. If you can, have a qualified personal trainer or coach check
  the plan you choose and watch your form, especially for the barbell lifts.</p>

  <h2>Use it safely</h2>
  <p>Talk to your doctor before starting if you have a heart condition, high blood pressure, an
  injury, are pregnant, or haven’t exercised in a long time.</p>
  <p>Start lighter than you think you need to. Stop an exercise if it causes sharp pain, dizziness
  or chest pain. Soreness a day or two later is normal; pain during a lift is not.</p>
  <p>Use safety bars, a spotter, or dumbbells you can drop safely for anything heavy you lift over
  your body. The app is provided as is, without any warranty, and you train at your own risk.</p>

  <h2>How the plans work</h2>
  <p>Each exercise has a range of reps, like 3 sets of 8 to 12. Keep the same weight and add a rep
  or two each time, until you reach the top of the range on every set. Then the app adds weight
  and you start again at the bottom: 10 lb (5 kg) for leg lifts and machines, 5 lb (2.5 kg) for
  upper-body barbell lifts, and the next dumbbell up.</p>
  <p>After each exercise, say how it felt. <b>Too hard</b> (or falling short of the range) twice
  in a row, or <b>Form broke</b> once, takes about 10% off. For bodyweight exercises, the app moves
  you to a harder or easier version instead.</p>
  <p>No idea what weight to use? Tap <b>Find your starting weight</b> in the workout. After a
  warm-up, do one set with a weight you could lift about 10 times, stopping when you have about 2
  reps left. From the weight and reps, the app estimates the most you could lift once, and works
  out a weight you can lift with a couple of reps to spare.</p>
  <p>To find your place again, open <b>All workouts in this plan</b> and tick off the ones you’ve done.</p>

  <h2>Add it to your phone</h2>
  <p>Add Strength to your home screen and it opens full screen like any other app, without
  the browser’s address bar.</p>

  <h3>iPhone or iPad</h3>
  <ol>
    <li>Open this page in <b>Safari</b>.</li>
    <li>Tap the <b>Share</b> button: a square with an arrow pointing up. It’s at the
      bottom of the screen on iPhone and at the top on iPad.</li>
    <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
    <li>If you see <b>Open as Web App</b>, make sure it’s switched on.</li>
    <li>Tap <b>Add</b>.</li>
  </ol>

  <h3>Android</h3>
  <ol>
    <li>Open this page in <b>Chrome</b>.</li>
    <li>Tap the menu button: three dots in the top corner.</li>
    <li>Tap <b>Add to home screen</b> or <b>Install app</b>, then <b>Install</b>.</li>
  </ol>
  <p>In Samsung Internet, tap the menu button (three lines), then <b>Add page to</b> and
  <b>Home screen</b>.</p>
  <p>From then on, open Strength from its icon on your home screen. Open it once while
  you’re online, and after that it works anywhere.</p>
  <p>To send Strength to someone else, tap the <b>Share</b> button at the top of the Workout or Exercises tab:
  three dots joined by lines. You can send it by text or email.</p>

  <h2>Feedback</h2>
  <p>Found a mistake, or have an exercise you’d like to see? Send an email.</p>
  <p><a class="btn" href="mailto:${FEEDBACK_EMAIL}?subject=Strength%20feedback">Email feedback</a></p>
  <p>Or write to <b>${FEEDBACK_EMAIL}</b>.</p>

  <h2>Privacy</h2>
  <p>Your settings and workouts are saved only on this device. The app doesn’t collect or send
  anything. Its files are delivered by GitHub Pages, like any website.</p>

  <h2>Copyright</h2>
  <p>&copy; ${YEAR} ${OWNER}. All rights reserved.</p>
  <p>You’re welcome to use the app. Its code, drawings and text may not be copied,
  changed or shared without permission.</p>
  <p>The exercises themselves are traditional and belong to no one. The drawings and
  instructions here are the app’s own.</p>

  <h2>Third-party software</h2>
  <p>Offline support uses Workbox by Google, under the MIT License.</p>
  <details>
    <summary>Show the license notices</summary>
    <pre data-notices></pre>
  </details>`;

/** Renders the About page into `main`. The license notices load when first opened. */
export function mountAbout(main: HTMLElement): void {
  main.innerHTML = html;
  const details = main.querySelector('details')!;
  const notices = main.querySelector<HTMLElement>('[data-notices]')!;
  let loaded = false;
  details.addEventListener('toggle', async () => {
    if (!details.open || loaded) return;
    notices.textContent = 'Loading…';
    try {
      const res = await fetch(NOTICES_URL);
      if (!res.ok) throw new Error(String(res.status));
      notices.textContent = await res.text();
      loaded = true;
    } catch {
      notices.textContent = 'Couldn’t load the notices. Connect to the internet once and try again.';
    }
  });
}
