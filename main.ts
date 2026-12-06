// THE SUNDAY WIRE — Today's News in One Image, Sunday 6 December 2026.
//
// Deterministic pixel renderer: draws a newspaper front page into its own
// RGB buffer with a hand-coded 5x7 bitmap font and hand-drawn scenes, then
// encodes a 1024x1024 PNG with node:zlib only. No network, no assets.
// Output: entry.png inside MAKEFUN_OUTPUT_DIR (default /output).

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024, H = 1024;
const buf = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [247, 243, 232];
const INK: RGB = [26, 26, 26];
const RED: RGB = [178, 34, 34];
const NAVY: RGB = [30, 58, 95];
const GOLD: RGB = [196, 145, 30];
const TEAL: RGB = [20, 110, 100];
const PLUM: RGB = [110, 40, 90];
const GREEN: RGB = [40, 120, 55];
const GREY: RGB = [110, 105, 95];
const WHITE: RGB = [255, 255, 255];
const SKY: RGB = [170, 205, 235];
const SAND: RGB = [225, 195, 140];
const SEA: RGB = [70, 130, 180];
const FLAME: RGB = [240, 120, 30];
const DARK: RGB = [45, 45, 50];

function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c);
}
function frame(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let j = cy - r; j <= cy + r; j++)
    for (let i = cx - r; i <= cx + r; i++)
      if ((i - cx) * (i - cx) + (j - cy) * (j - cy) <= r * r) px(i, j, c);
}
function tri(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = 0; j < h; j++) {
    const half = Math.floor((w / 2) * (j / h));
    for (let i = x + Math.floor(w / 2) - half; i <= x + Math.floor(w / 2) + half; i++) px(i, y + j, c);
  }
}
function triDown(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = 0; j < h; j++) {
    const half = Math.floor((w / 2) * (1 - j / h));
    for (let i = x + Math.floor(w / 2) - half; i <= x + Math.floor(w / 2) + half; i++) px(i, y + j, c);
  }
}

// 5x7 bitmap font, rows top to bottom, 1 = ink.
const FONT: Record<string, string[]> = {
  A: ["01110","10001","10001","11111","10001","10001","10001"],
  B: ["11110","10001","10001","11110","10001","10001","11110"],
  C: ["01110","10001","10000","10000","10000","10001","01110"],
  D: ["11100","10010","10001","10001","10001","10010","11100"],
  E: ["11111","10000","10000","11110","10000","10000","11111"],
  F: ["11111","10000","10000","11110","10000","10000","10000"],
  G: ["01110","10001","10000","10111","10001","10001","01111"],
  H: ["10001","10001","10001","11111","10001","10001","10001"],
  I: ["01110","00100","00100","00100","00100","00100","01110"],
  J: ["00111","00010","00010","00010","00010","10010","01100"],
  K: ["10001","10010","10100","11000","10100","10010","10001"],
  L: ["10000","10000","10000","10000","10000","10000","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"],
  N: ["10001","11001","10101","10011","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"],
  P: ["11110","10001","10001","11110","10000","10000","10000"],
  Q: ["01110","10001","10001","10001","10101","10010","01101"],
  R: ["11110","10001","10001","11110","10100","10010","10001"],
  S: ["01111","10000","10000","01110","00001","00001","11110"],
  T: ["11111","00100","00100","00100","00100","00100","00100"],
  U: ["10001","10001","10001","10001","10001","10001","01110"],
  V: ["10001","10001","10001","10001","10001","01010","00100"],
  W: ["10001","10001","10001","10101","10101","10101","01010"],
  X: ["10001","01010","00100","00100","00100","01010","10001"],
  Y: ["10001","01010","00100","00100","00100","00100","00100"],
  Z: ["11111","00001","00010","00100","01000","10000","11111"],
  "0": ["01110","10001","10011","10101","11001","10001","01110"],
  "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00110","01000","10000","11111"],
  "3": ["11111","00010","00100","00010","00001","10001","01110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"],
  "5": ["11111","10000","11110","00001","00001","10001","01110"],
  "6": ["00110","01000","10000","11110","10001","10001","01110"],
  "7": ["11111","00001","00010","00100","01000","01000","01000"],
  "8": ["01110","10001","10001","01110","10001","10001","01110"],
  "9": ["01110","10001","10001","01111","00001","00010","01100"],
  " ": ["00000","00000","00000","00000","00000","00000","00000"],
  ".": ["00000","00000","00000","00000","00000","01100","01100"],
  ",": ["00000","00000","00000","00000","01100","00100","01000"],
  "'": ["00100","00100","01000","00000","00000","00000","00000"],
  "-": ["00000","00000","00000","01111","00000","00000","00000"],
  ":": ["00000","01100","01100","00000","01100","01100","00000"],
  ";": ["00000","01100","01100","00000","01100","00100","01000"],
  "!": ["00100","00100","00100","00100","00100","00000","00100"],
  "?": ["01110","10001","00001","00110","00100","00000","00100"],
  "/": ["00001","00010","00010","00100","01000","01000","10000"],
  "(": ["00010","00100","01000","01000","01000","00100","00010"],
  ")": ["01000","00100","00010","00010","00010","00100","01000"],
  "%": ["11001","11010","00010","00100","01000","01011","10011"],
  "+": ["00000","00100","00100","01110","00100","00100","00000"],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "1") rect(cx + col * scale, y + r * scale, scale, scale, c);
    cx += 6 * scale;
  }
}
function drawCentered(y: number, s: string, scale: number, c: RGB): void {
  drawText(Math.floor((W - textWidth(s, scale)) / 2), y, s, scale, c);
}
function lines(x: number, y: number, ls: string[], scale: number, c: RGB, gap = 5): void {
  ls.forEach((s, i) => drawText(x, y + i * (7 * scale + gap), s, scale, c));
}

// ---------- scenes (small hand-drawn illustrations) ----------
function sceneMine(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY); circle(x + w - 42, y + 24, 15, GOLD);
  tri(x + 6, y + h - 62, 150, 62, [150, 120, 80]); tri(x + w - 160, y + h - 62, 170, 62, [160, 128, 86]);
  rect(x, y + h - 26, w, 26, SAND);
  // headframe
  const hx = x + Math.floor(w / 2) - 30;
  rect(hx, y + h - 78, 6, 52, DARK); rect(hx + 54, y + h - 78, 6, 52, DARK);
  rect(hx - 4, y + h - 82, 68, 6, DARK); circle(hx + 30, y + h - 66, 9, DARK);
  rect(hx + 12, y + h - 26, 36, 10, DARK);
  frame(x, y, w, h, 3, INK);
}
function sceneTunnel(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [90, 90, 96]);
  rect(x + 26, y + 12, w - 52, h - 12, [30, 30, 34]);
  rect(x + 40, y + h - 30, 62, 20, [200, 60, 40]); // truck body
  rect(x + 102, y + h - 24, 18, 14, [160, 160, 170]); // cab
  circle(x + 56, y + h - 8, 6, DARK); circle(x + 92, y + h - 8, 6, DARK);
  tri(x + 52, y + 6, 18, 26, FLAME); tri(x + 76, y + 2, 22, 32, [255, 170, 40]); tri(x + 64, y + 12, 14, 20, [255, 220, 90]);
  frame(x, y, w, h, 3, INK);
}
function sceneJet(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, Math.floor(h * 0.62), SKY); rect(x, y + Math.floor(h * 0.62), w, h - Math.floor(h * 0.62), SEA);
  circle(x + 34, y + 20, 12, GOLD);
  const jx = x + 52, jy = y + 22;
  rect(jx, jy + 10, 92, 10, DARK); tri(jx + 78, jy + 4, 26, 16, DARK);
  triDown(jx + 8, jy - 2, 20, 14, DARK); rect(jx + 40, jy + 18, 26, 12, DARK);
  for (let i = 0; i < 7; i++) rect(x + 18 + i * 30, y + Math.floor(h * 0.62) + 10 + (i % 2) * 8, 16, 3, WHITE);
  frame(x, y, w, h, 3, INK);
}
function sceneWhiteHouse(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY); rect(x, y + h - 10, w, 10, GREEN);
  const bx = x + Math.floor(w / 2) - 62, by = y + h - 36;
  rect(bx, by, 124, 26, WHITE); rect(bx - 8, by - 6, 140, 6, [200, 200, 205]);
  tri(bx + 40, by - 16, 44, 10, [200, 200, 205]);
  for (let i = 0; i < 4; i++) rect(bx + 14 + i * 30, by + 3, 8, 23, [170, 170, 180]);
  rect(bx + 56, by + 10, 12, 16, DARK);
  rect(x + Math.floor(w / 2) - 1, y + 2, 2, 12, DARK); rect(x + Math.floor(w / 2) + 1, y + 2, 14, 8, RED);
  frame(x, y, w, h, 3, INK);
}
function sceneTents(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [150, 165, 180]);
  for (let i = 0; i < 16; i++) { const rx = x + 8 + i * 13; rect(rx, y + 4 + (i % 3) * 5, 2, 12, [70, 100, 140]); }
  rect(x, y + h - 16, w, 16, [90, 110, 130]);
  tri(x + 14, y + h - 52, 64, 36, [235, 225, 200]); tri(x + 88, y + h - 48, 56, 32, [210, 190, 160]);
  tri(x + 152, y + h - 52, 64, 36, [225, 205, 175]);
  rect(x + 40, y + h - 30, 12, 14, DARK); rect(x + 112, y + h - 26, 10, 12, DARK);
  frame(x, y, w, h, 3, INK);
}
function sceneFootball(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, GREEN);
  frame(x + 8, y + 8, w - 16, h - 16, 3, WHITE);
  rect(x + Math.floor(w / 2) - 2, y + 8, 4, h - 16, WHITE);
  circle(x + Math.floor(w / 2), y + Math.floor(h / 2), 15, WHITE); circle(x + Math.floor(w / 2), y + Math.floor(h / 2), 12, GREEN);
  circle(x + Math.floor(w / 2) + 34, y + Math.floor(h / 2) - 8, 10, WHITE); circle(x + Math.floor(w / 2) + 34, y + Math.floor(h / 2) - 8, 4, DARK);
  frame(x, y, w, h, 3, INK);
}

// ---------- page ----------
rect(0, 0, W, H, PAPER);
frame(10, 10, W - 20, H - 20, 4, INK);

// Masthead
drawCentered(26, "THE SUNDAY WIRE", 8, INK);
rect(24, 92, W - 48, 4, INK);
drawCentered(104, "SUNDAY 6 DECEMBER 2026 - THE WORLD NEWS OF ONE DAY, ON ONE PAGE", 2, INK);
rect(24, 128, W - 48, 3, RED);

// Lead story
const LX = 28, LY = 138, LW = W - 56;
rect(LX, LY, LW, 26, RED);
drawText(LX + 10, LY + 6, "LEAD STORY - BALOCHISTAN, PAKISTAN", 2, WHITE);
lines(LX + 4, LY + 36, ["MINE ATTACK: FIVE KILLED,", "HOSTAGES SEIZED AT REKO DIQ"], 5, INK, 8);
sceneMine(LX + 4, LY + 122, LW - 8, 80);
lines(LX + 4, LY + 210, [
  "MILITANTS ATTACKED THE REKO DIQ COPPER-GOLD MINING PROJECT. FIVE PEOPLE WERE",
  "KILLED AND 14 WOUNDED, AND FOREIGN HOSTAGES WERE SEIZED. PAKISTAN SAID ALL",
  "ATTACKERS WERE LATER KILLED; FREEING THE HOSTAGES WAS THE TOP PRIORITY.",
], 2, INK, 6);
drawText(LX + 4, LY + 272, "SOURCE: ARY NEWS AND WH NEWS - 6 DECEMBER 2026", 2, RED);
frame(LX, LY, LW, 300, 3, INK);

// Story cards
interface Card {
  x: number; y: number; w: number; h: number; color: RGB; tag: string;
  head: string[]; body: string[]; source: string; scene: (x: number, y: number, w: number, h: number) => void;
}
function drawCard(c: Card): void {
  rect(c.x, c.y, c.w, 24, c.color);
  drawText(c.x + 8, c.y + 5, c.tag, 2, WHITE);
  lines(c.x + 8, c.y + 32, c.head, 3, INK, 6);
  c.scene(c.x + 8, c.y + 86, c.w - 16, 44);
  lines(c.x + 8, c.y + 136, c.body, 2, INK, 4);
  drawText(c.x + 8, c.y + c.h - 22, c.source, 2, c.color);
  frame(c.x, c.y, c.w, c.h, 3, INK);
}
const CW = 468, CH = 216, GY = 448;
drawCard({ x: 28, y: GY, w: CW, h: CH, color: NAVY, tag: "CHINA - FUJIAN",
  head: ["TRUCK FIRE IN TUNNEL", "KILLS 26 PEOPLE"],
  body: ["A SEMI-TRAILER TRUCK CAUGHT FIRE", "IN THE JIKENG TUNNEL ON THE", "SHENYANG-HAIKOU EXPRESSWAY."],
  source: "SOURCE: WH NEWS - 6 DEC 2026", scene: sceneTunnel });
drawCard({ x: 528, y: GY, w: CW, h: CH, color: TEAL, tag: "MIDDLE EAST - HORMUZ",
  head: ["US F-16 DOWN NEAR", "HORMUZ; PILOT SAVED"],
  body: ["A US AIR FORCE F-16 CRASHED NEAR", "THE STRAIT OF HORMUZ. ITS PILOT", "WAS RESCUED BY A DRONE BOAT."],
  source: "SOURCE: WH NEWS - 6 DEC 2026", scene: sceneJet });
drawCard({ x: 28, y: GY + CH + 12, w: CW, h: CH, color: PLUM, tag: "UNITED STATES",
  head: ["TRUMP NAMES WALTZ", "AS PRESS SECRETARY"],
  body: ["PRESIDENT TRUMP PICKED UN ENVOY", "MIKE WALTZ AS NEXT WHITE HOUSE", "PRESS SECRETARY, FROM 1 JAN 2027."],
  source: "SOURCE: DAILY JAGRAN - 6 DEC 2026", scene: sceneWhiteHouse });
drawCard({ x: 528, y: GY + CH + 12, w: CW, h: CH, color: GOLD, tag: "GAZA - AID WARNING",
  head: ["RAIN FLOODS GAZA", "TENT CAMPS"],
  body: ["HEAVY RAIN FLOODED CAMPS HOLDING", "ABOUT 1.4 MILLION DISPLACED PEOPLE.", "AID GROUPS WARN OF WINTER DISEASE."],
  source: "SOURCE: VOCEMUNDI - 6 DEC 2026", scene: sceneTents });

// Bottom sport strip
const BY = 902;
sceneFootball(36, BY + 8, 190, 64);
lines(240, BY + 6, [
  "SPORT: BRENTFORD 1-1 MAN CITY - THIAGO'S 88TH-MINUTE EQUALISER",
  "CANCELLED HAALAND'S OPENER. SOURCE: DATELINE WIRE - 6 DEC 2026",
  "CHESS: WORLD CHAMPION GUKESH DREW GAME 8 AGAINST SINDAROV.",
  "SOURCE: THE DAILY JAGRAN - 6 DECEMBER 2026",
], 2, INK, 4);
frame(28, BY, W - 56, 80, 3, GREEN);

drawCentered(990, "EVERY STORY ABOVE WAS REPORTED ON 6 DECEMBER 2026 - SOURCES ON EACH CARD", 2, GREY);

// ---------- PNG encode ----------
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0;
    Buffer.from(buf.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), encodePNG());
