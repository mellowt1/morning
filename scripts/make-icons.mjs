// Draws the app icon (Paul's pick, 2026-12-28): a record that rises like the sun, with the morning
// light behind it and on the vinyl. One drawing, at 1024, scaled down to the PNG sizes iOS and
// Android want. Full-bleed squares: iOS rounds them itself.
//   npm run icons
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const root = new URL('../app/icons/', import.meta.url);
const SIZES = [['icon-180.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['icon-512-maskable.png', 512], ['apps/morning.png', 180]];

function draw(sizes) {
  const S = 1024;
  const big = Object.assign(document.createElement('canvas'), { width: S, height: S });
  const c = big.getContext('2d');
  const X = 512, Y = 846, R = 552; // the record's middle and size; its lower half is below the edge
  const stops = (g, list) => { for (const [at, color] of list) g.addColorStop(at, color); return g; };
  const down = (a, b, list) => stops(c.createLinearGradient(0, a, 0, b), list);
  const disc = (r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(X, Y, r, 0, Math.PI * 2); c.fill(); };
  const ring = (r, width, color) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(X, Y, r, 0, Math.PI * 2); c.stroke(); };

  // the sky, and the glow behind the record
  c.fillStyle = down(0, 820, [[0, '#ff4a1c'], [0.55, '#ff7a1f'], [1, '#ffb02e']]);
  c.fillRect(0, 0, S, S);
  c.fillStyle = stops(c.createRadialGradient(X, Y, R * 0.9, X, Y, R * 1.34), [[0, 'rgba(255,214,110,.85)'], [1, 'rgba(255,190,80,0)']]);
  c.fillRect(0, 0, S, S);

  // the vinyl, with light on two sides: [where on the circle, how wide, how strong]
  disc(R, '#141416');
  c.save();
  c.beginPath(); c.arc(X, Y, R * 0.985, 0, Math.PI * 2); c.clip();
  const light = [[0.635, 0.028, 0.62], [0.665, 0.055, 0.22], [0.865, 0.028, 0.5], [0.835, 0.055, 0.18]];
  const shine = c.createConicGradient(0, X, Y);
  for (let i = 0; i <= 180; i++) {
    const at = i / 180;
    const v = light.reduce((sum, [mid, wide, strong]) => {
      const d = Math.min(Math.abs(at - mid), 1 - Math.abs(at - mid));
      return sum + strong * Math.exp(-(d * d) / (2 * wide * wide));
    }, 0);
    shine.addColorStop(at, `rgba(255,196,140,${Math.min(v, 1).toFixed(3)})`);
  }
  c.fillStyle = shine;
  c.fillRect(0, 0, S, S);
  for (let r = R * 0.46; r < R * 0.96; r += 9) ring(r, 3.8, 'rgba(0,0,0,.3)');
  for (const at of [0.86, 0.73, 0.6]) ring(R * at, 10, 'rgba(0,0,0,.65)');
  c.restore();
  ring(R - 3, 5, 'rgba(255,205,140,.55)');

  // the label: the sun
  disc(R * 0.425, '#0d0d0f');
  disc(R * 0.405, down(Y - R * 0.4, Y + R * 0.3, [[0, '#ffe27a'], [1, '#ffb21f']]));
  disc(R * 0.075, '#1a1210');

  return sizes.map((size) => {
    const out = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const o = out.getContext('2d', { alpha: false });
    o.imageSmoothingQuality = 'high';
    o.drawImage(big, 0, 0, size, size);
    return out.toDataURL('image/png').split(',')[1];
  });
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const pngs = await page.evaluate(draw, SIZES.map(([, size]) => size));
  SIZES.forEach(([name], i) => {
    const png = Buffer.from(pngs[i], 'base64');
    writeFileSync(new URL(name, root), png);
    console.log(name, png.length, 'bytes');
  });
} finally {
  await browser.close();
}
