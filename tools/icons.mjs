// Minimalist parcel box icon for jp-post-size (#345747 sage on #f5f3ec paper or inverse).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function onSegment(px, py, ax, ay, bx, by, halfWidth) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const len2 = vx * vx + vy * vy;
  const t = len2 ? Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2)) : 0;
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return dx * dx + dy * dy <= halfWidth * halfWidth;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const stroke = n * 0.032;
  // Hexagon / isometric parcel outline + inner Y-seam + caliper tick bar
  const cx = n * 0.5, cy = n * 0.52;
  const rx = n * 0.28, ry = n * 0.145, h = n * 0.25;
  const top = [cx, cy - h];
  const tl = [cx - rx, cy - h + ry];
  const tr = [cx + rx, cy - h + ry];
  const mid = [cx, cy - h + ry * 2];
  const bl = [cx - rx, cy + ry];
  const br = [cx + rx, cy + ry];
  const bot = [cx, cy + ry * 2];
  const segments = [
    [top, tl], [top, tr], [tl, mid], [tr, mid],
    [tl, bl], [tr, br], [mid, bot], [bl, bot], [br, bot],
    // Subtle ruler tick line below parcel
    [[cx - rx * 0.85, cy + ry * 2.55], [cx + rx * 0.85, cy + ry * 2.55]],
    [[cx - rx * 0.85, cy + ry * 2.38], [cx - rx * 0.85, cy + ry * 2.72]],
    [[cx + rx * 0.85, cy + ry * 2.38], [cx + rx * 0.85, cy + ry * 2.72]]
  ];

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5, py = y + 0.5;
      const ink = segments.some(([a, b]) => onSegment(px, py, a[0], a[1], b[0], b[1], stroke));
      data.writeUIntBE(ink ? 0xf5f3ec : 0x345747, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
