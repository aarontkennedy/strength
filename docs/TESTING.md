# Testing

- `npm test`: Vitest (jsdom) with coverage; lines, branches, functions and statements must
  stay at 95% or more. Covers the exercise data, every pose of every drawing, and the pages.
- `npm run test:e2e`: Playwright on an iPhone 13 (WebKit) and a Pixel 7 (Chromium), against
  the production build: the main flow, playing, no sideways scrolling on any exercise
  page, and (Chromium only, which supports service workers in tests) every exercise offline.
- `npm run licenses`: every dependency's license is on the allowed list.
