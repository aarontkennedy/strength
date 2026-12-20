// Generates the app icons as PNGs with no dependencies. Flat design, in the app's colors: a
// dumbbell on the green background, with the red dotted path a lift follows arcing over it.
// Run with `npm run icons`.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const OUT = new URL('../public/icons/', import.meta.url);
const BG = [0x1d, 0x6b, 0x55];
const PLATE = [0xee, 0xf4, 0xf1];
const BAR = [0xb9, 0xc6, 0xc1];
const RED = [0xf0, 0x8a, 0x74];
const SAMPLES = 4; // supersampling per axis for clean edges

// Drawn in a 100 by 100 space, inside the middle 80% so it survives a phone cropping the
// icon to a circle.

/** Whether (x, y) is inside a rectangle with rounded corners. */
function rounded(x, y, x0, y0, x1, y1, r) {
  const cx = Math.max(x0 + r, Math.min(x1 - r, x));
  const cy = Math.max(y0 + r, Math.min(y1 - r, y));
  return Math.hypot(x - cx, y - cy) <= r;
}

const PLATES = [
  [22, 38, 30, 70], [30, 30, 39, 78], [61, 30, 70, 78], [70, 38, 78, 70],
];

/** The color at (u, v), each 0 to 1 across the icon. Later shapes are drawn over earlier ones. */
function colorAt(u, v) {
  const x = u * 100;
  const y = v * 100;
  let color = BG;
  // The dotted arc: dots along a circle over the bar.
  const a = Math.atan2(y - 66, x - 50);
  const r = Math.hypot(x - 50, y - 66);
  if (a < -0.35 && a > -Math.PI + 0.35 && Math.abs(r - 44) < 2.2) {
    const along = (a * 44) % 7.5;
    if (Math.abs(along) % 7.5 < 3.6) color = RED;
  }
  if (rounded(x, y, 16, 50.5, 84, 57.5, 2)) color = BAR;
  for (const [x0, y0, x1, y1] of PLATES) if (rounded(x, y, x0, y0, x1, y1, 2.5)) color = PLATE;
  return color;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size) {
  const stride = size * 3 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const c = colorAt((x + (sx + 0.5) / SAMPLES) / size, (y + (sy + 0.5) / SAMPLES) / size);
          for (let ch = 0; ch < 3; ch++) sum[ch] += c[ch];
        }
      }
      const o = y * stride + 1 + x * 3;
      for (let ch = 0; ch < 3; ch++) raw[o + ch] = Math.round(sum[ch] / (SAMPLES * SAMPLES));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  writeFileSync(new URL(name, OUT), png(size));
  console.log(`wrote public/icons/${name}`);
}
