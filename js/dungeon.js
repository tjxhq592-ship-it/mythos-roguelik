"use strict";

// ============================================================
// ダンジョン生成 & 視界計算
// ============================================================

const MAP_W = 48;
const MAP_H = 26;

const T_WALL = 0;
const T_FLOOR = 1;
const T_STAIRS = 2;

function randInt(rng, min, max) {
  // min〜max (両端含む)
  return min + Math.floor(rng() * (max - min + 1));
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// mulberry32 乱数生成器(シード付き)
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 部屋+通路方式のマップ生成
// 戻り値: { tiles, rooms, stairs: {x,y} }
function generateMap(rng) {
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    tiles.push(new Array(MAP_W).fill(T_WALL));
  }

  const rooms = [];
  const maxRooms = 12;
  const attempts = 60;

  for (let i = 0; i < attempts && rooms.length < maxRooms; i++) {
    const w = randInt(rng, 4, 9);
    const h = randInt(rng, 3, 6);
    const x = randInt(rng, 1, MAP_W - w - 2);
    const y = randInt(rng, 1, MAP_H - h - 2);
    const room = { x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) };

    let overlaps = false;
    for (const r of rooms) {
      if (x <= r.x + r.w && x + w >= r.x && y <= r.y + r.h && y + h >= r.y) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;

    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        tiles[ry][rx] = T_FLOOR;
      }
    }

    if (rooms.length > 0) {
      // 直前の部屋とL字通路でつなぐ
      const prev = rooms[rooms.length - 1];
      if (rng() < 0.5) {
        carveH(tiles, prev.cx, room.cx, prev.cy);
        carveV(tiles, prev.cy, room.cy, room.cx);
      } else {
        carveV(tiles, prev.cy, room.cy, prev.cx);
        carveH(tiles, prev.cx, room.cx, room.cy);
      }
    }
    rooms.push(room);
  }

  // 追加の環状通路(離れた部屋同士を1〜2本つなぐ)
  if (rooms.length >= 4) {
    for (let n = 0; n < 2; n++) {
      const a = pick(rng, rooms);
      const b = pick(rng, rooms);
      if (a === b) continue;
      carveH(tiles, a.cx, b.cx, a.cy);
      carveV(tiles, a.cy, b.cy, b.cx);
    }
  }

  // 階段は最初の部屋(プレイヤー開始地点)から最も遠い部屋へ
  const start = rooms[0];
  let far = rooms[0];
  let farDist = -1;
  for (const r of rooms) {
    const d = Math.abs(r.cx - start.cx) + Math.abs(r.cy - start.cy);
    if (d > farDist) { farDist = d; far = r; }
  }
  tiles[far.cy][far.cx] = T_STAIRS;

  return { tiles, rooms, stairs: { x: far.cx, y: far.cy }, startRoom: start, bossRoom: far };
}

function carveH(tiles, x1, x2, y) {
  const [a, b] = x1 < x2 ? [x1, x2] : [x2, x1];
  for (let x = a; x <= b; x++) tiles[y][x] = T_FLOOR;
}

function carveV(tiles, y1, y2, x) {
  const [a, b] = y1 < y2 ? [y1, y2] : [y2, y1];
  for (let y = a; y <= b; y++) tiles[y][x] = T_FLOOR;
}

function inBounds(x, y) {
  return x >= 0 && x < MAP_W && y >= 0 && y < MAP_H;
}

function isWalkableTile(tiles, x, y) {
  return inBounds(x, y) && tiles[y][x] !== T_WALL;
}

// ---- 視界計算(ブレゼンハム レイキャスト) ----
// 半径 radius の正方形境界へ光線を飛ばし、壁で遮られるまでを可視とする
function computeFov(tiles, px, py, radius) {
  const visible = new Set();
  visible.add(py * MAP_W + px);

  const castRay = (tx, ty) => {
    let x0 = px, y0 = py;
    const dx = Math.abs(tx - x0), dy = Math.abs(ty - y0);
    const sx = x0 < tx ? 1 : -1, sy = y0 < ty ? 1 : -1;
    let err = dx - dy;
    while (true) {
      if (x0 === tx && y0 === ty) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
      if (!inBounds(x0, y0)) break;
      const ddx = x0 - px, ddy = y0 - py;
      if (ddx * ddx + ddy * ddy > radius * radius + radius) break;
      visible.add(y0 * MAP_W + x0);
      if (tiles[y0][x0] === T_WALL) break;
    }
  };

  for (let x = px - radius; x <= px + radius; x++) {
    castRay(x, py - radius);
    castRay(x, py + radius);
  }
  for (let y = py - radius; y <= py + radius; y++) {
    castRay(px - radius, y);
    castRay(px + radius, y);
  }
  return visible;
}
