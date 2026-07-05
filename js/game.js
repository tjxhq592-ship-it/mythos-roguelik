"use strict";

// ============================================================
// 神話の深淵 — MYTHIC ABYSS : ゲームエンジン
// ============================================================

const CELL = 18;
const FOV_RADIUS = 8;
const INV_MAX = 10;

const canvas = document.getElementById("map");
const ctx = canvas.getContext("2d");
canvas.width = MAP_W * CELL;
canvas.height = MAP_H * CELL;

const $ = (id) => document.getElementById(id);

let G = null; // ゲーム状態

// ------------------------------------------------------------
// 初期化 & 状態遷移
// ------------------------------------------------------------

function newGame(blessing) {
  const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
  G = {
    rng: makeRng(seed),
    floorIdx: 0,
    map: null,
    explored: new Set(),
    visible: new Set(),
    enemies: [],
    items: [],
    stairsUnlocked: false,
    messages: [],
    state: "play",
    player: {
      x: 0, y: 0,
      hp: 30, maxhp: 30,
      baseAtk: 5, baseDef: 1,
      weapon: null, armor: null,
      level: 1, xp: 0, xpNext: 20,
      inventory: [],
      hasAnkh: false,
      blessing,
      kills: 0, turns: 0,
    },
  };

  const p = G.player;
  if (blessing.id === "thor") p.baseAtk += 3;
  if (blessing.id === "isis") { p.maxhp += 12; p.hp += 12; }
  if (blessing.id === "brigid") { p.baseAtk += 1; p.baseDef += 2; }

  addMsg(`${blessing.name}を受け、深淵への扉をくぐった。`, "system");
  enterFloor(0);
}

function enterFloor(idx) {
  G.floorIdx = idx;
  const fl = FLOORS[idx];
  G.map = generateMap(G.rng);
  G.explored = new Set();
  G.enemies = [];
  G.items = [];
  G.stairsUnlocked = false;

  const p = G.player;
  p.x = G.map.startRoom.cx;
  p.y = G.map.startRoom.cy;

  spawnEnemies(fl);
  spawnItems(fl);

  if (idx > 0) {
    const heal = Math.floor(p.maxhp * 0.2);
    p.hp = Math.min(p.maxhp, p.hp + heal);
  }

  addMsg(`【第${idx + 1}層 ${fl.myth}「${fl.name}」】`, "floor");
  addMsg(fl.desc, "flavor");
  updateFov();
  render();
}

function spawnEnemies(fl) {
  const count = 6 + G.floorIdx + randInt(G.rng, 0, 2);
  const occupied = () => new Set(G.enemies.map((e) => e.y * MAP_W + e.x));

  for (let i = 0; i < count; i++) {
    const key = pick(G.rng, fl.enemies);
    const pos = randomFloorTile((x, y) => {
      const sr = G.map.startRoom;
      const inStart = x >= sr.x && x < sr.x + sr.w && y >= sr.y && y < sr.y + sr.h;
      return !inStart && !occupied().has(y * MAP_W + x);
    });
    if (!pos) continue;
    G.enemies.push(makeEnemy(key, pos.x, pos.y));
  }

  // ボスは階段の部屋に配置
  const br = G.map.bossRoom;
  const bossPos = randomTileInRoom(br, (x, y) =>
    G.map.tiles[y][x] === T_FLOOR && !occupied().has(y * MAP_W + x)
  ) || { x: br.cx, y: Math.max(1, br.cy - 1) };
  G.enemies.push(makeEnemy(fl.boss, bossPos.x, bossPos.y));
}

function makeEnemy(key, x, y) {
  const def = MONSTERS[key];
  return { key, def, x, y, hp: def.hp, boss: !!def.boss, awake: false };
}

function spawnItems(fl) {
  const tier = G.floorIdx + 1;
  const pool = [];
  for (const [key, def] of Object.entries(ITEM_DEFS)) {
    if (def.tier > tier + 1 || def.tier < tier - 3) continue;
    let w = { potion: 40, scroll: 25, weapon: 15, armor: 12, artifact: 8 }[def.kind];
    if (def.tier === tier || def.tier === tier + 1) w += 10; // 現在の階に合った物を優先
    pool.push({ key, def, w });
  }
  const totalW = pool.reduce((s, e) => s + e.w, 0);

  const count = randInt(G.rng, 3, 5);
  for (let i = 0; i < count; i++) {
    let r = G.rng() * totalW;
    let chosen = pool[0];
    for (const e of pool) { r -= e.w; if (r <= 0) { chosen = e; break; } }
    const pos = randomFloorTile((x, y) =>
      !G.items.some((it) => it.x === x && it.y === y) &&
      G.map.tiles[y][x] === T_FLOOR
    );
    if (!pos) continue;
    G.items.push({ key: chosen.key, def: chosen.def, x: pos.x, y: pos.y });
  }
}

function randomFloorTile(extra) {
  for (let i = 0; i < 300; i++) {
    const x = randInt(G.rng, 1, MAP_W - 2);
    const y = randInt(G.rng, 1, MAP_H - 2);
    if (G.map.tiles[y][x] !== T_FLOOR) continue;
    if (extra && !extra(x, y)) continue;
    return { x, y };
  }
  return null;
}

function randomTileInRoom(room, extra) {
  for (let i = 0; i < 60; i++) {
    const x = randInt(G.rng, room.x, room.x + room.w - 1);
    const y = randInt(G.rng, room.y, room.y + room.h - 1);
    if (extra && !extra(x, y)) continue;
    return { x, y };
  }
  return null;
}

// ------------------------------------------------------------
// プレイヤー行動
// ------------------------------------------------------------

function playerAtk() {
  const p = G.player;
  let atk = p.baseAtk + (p.weapon ? p.weapon.def.atk : 0);
  if (p.blessing.id === "susanoo" && p.hp <= p.maxhp * 0.3) atk += 6;
  return atk;
}

function playerDef() {
  const p = G.player;
  return p.baseDef + (p.armor ? p.armor.def.def : 0);
}

function handleAction(action) {
  if (!G) return;
  if (G.state === "inventory") {
    if (action.type === "inventory" || action.type === "cancel") closeInventory();
    return;
  }
  if (G.state !== "play") return;

  let turnUsed = false;

  switch (action.type) {
    case "move":
      turnUsed = tryMove(action.dx, action.dy);
      break;
    case "wait":
      turnUsed = true;
      break;
    case "stairs":
      turnUsed = tryStairs();
      break;
    case "inventory":
      openInventory();
      return;
  }

  if (turnUsed) {
    enemyTurn();
    postTurn();
  }
  render();
}

function tryMove(dx, dy) {
  const p = G.player;
  const nx = p.x + dx, ny = p.y + dy;
  if (!isWalkableTile(G.map.tiles, nx, ny)) return false;

  const enemy = G.enemies.find((e) => e.x === nx && e.y === ny);
  if (enemy) {
    attackEnemy(enemy);
    return true;
  }

  p.x = nx; p.y = ny;
  pickupHere();
  if (G.map.tiles[ny][nx] === T_STAIRS) {
    addMsg(G.stairsUnlocked
      ? "下り階段だ。(▼ボタン / > キーで降りる)"
      : "階段は封印されている。この階の主を倒さねばならない。", "system");
  }
  updateFov();
  return true;
}

function attackEnemy(enemy) {
  const p = G.player;
  let dmg = Math.max(1, playerAtk() - enemy.def.def + randInt(G.rng, -1, 1));

  let critChance = 0.05;
  if (p.blessing.id === "amaterasu") critChance += 0.12;
  const crit = G.rng() < critChance;
  if (crit) dmg *= 2;

  enemy.hp -= dmg;
  addMsg(`${enemy.def.name}に${dmg}のダメージ${crit ? "!! 会心の一撃!" : "。"}`, crit ? "crit" : "combat");

  if (p.blessing.id === "zeus" && enemy.hp > 0 && G.rng() < 0.2) {
    enemy.hp -= 8;
    addMsg(`ゼウスの雷が${enemy.def.name}を撃った!(+8)`, "bless");
  }

  if (enemy.hp <= 0) killEnemy(enemy);
}

function killEnemy(enemy) {
  const p = G.player;
  G.enemies = G.enemies.filter((e) => e !== enemy);
  p.kills++;

  let xp = enemy.def.xp;
  if (p.blessing.id === "odin") xp = Math.floor(xp * 1.3);
  addMsg(`${enemy.def.name}を倒した!(経験値+${xp})`, "kill");
  gainXp(xp);

  if (enemy.boss) {
    if (G.floorIdx === FLOORS.length - 1) {
      winGame();
      return;
    }
    G.stairsUnlocked = true;
    addMsg(`${FLOORS[G.floorIdx].name}の主は滅びた。封印が解け、階段が姿を現す…`, "floor");
  }
}

function gainXp(xp) {
  const p = G.player;
  p.xp += xp;
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level++;
    p.xpNext = Math.floor(20 * Math.pow(p.level, 1.4));
    p.maxhp += 6;
    p.hp = Math.min(p.maxhp, p.hp + 6);
    p.baseAtk += 1;
    if (p.level % 2 === 0) p.baseDef += 1;
    addMsg(`レベル${p.level}に上がった!力が湧いてくる。`, "levelup");
  }
}

function pickupHere() {
  const p = G.player;
  const idx = G.items.findIndex((it) => it.x === p.x && it.y === p.y);
  if (idx < 0) return;
  const item = G.items[idx];

  // 即時発動アーティファクト
  if (item.def.kind === "artifact") {
    if (item.def.effect === "maxhp15") {
      p.maxhp += 15; p.hp += 15;
      addMsg(`${item.def.name}を拾った。生命力が満ちる(最大HP+15)。`, "item");
      G.items.splice(idx, 1);
      return;
    }
    if (item.def.effect === "apple") {
      p.maxhp += 10; p.hp = p.maxhp;
      addMsg(`${item.def.name}を齧った。体が若返る(最大HP+10、全回復)!`, "item");
      G.items.splice(idx, 1);
      return;
    }
    if (item.def.effect === "revive") {
      if (p.hasAnkh) {
        addMsg("アンクは既に持っている。", "system");
        return;
      }
      p.hasAnkh = true;
      addMsg(`${item.def.name}を拾った。一度だけ死を免れるだろう。`, "item");
      G.items.splice(idx, 1);
      return;
    }
  }

  if (p.inventory.length >= INV_MAX) {
    addMsg(`${item.def.name}があるが、持ち物がいっぱいだ。`, "system");
    return;
  }
  p.inventory.push(item);
  G.items.splice(idx, 1);
  addMsg(`${item.def.name}を手に入れた。`, "item");
}

function tryStairs() {
  const p = G.player;
  if (G.map.tiles[p.y][p.x] !== T_STAIRS) {
    addMsg("ここに階段はない。", "system");
    return false;
  }
  if (!G.stairsUnlocked) {
    addMsg("階段は封印されている。この階の主を倒せ。", "system");
    return false;
  }
  enterFloor(G.floorIdx + 1);
  return false; // enterFloor内で描画済み。敵ターンは発生させない
}

// ------------------------------------------------------------
// アイテム使用
// ------------------------------------------------------------

function useItem(idx) {
  const p = G.player;
  const item = p.inventory[idx];
  if (!item) return;
  const d = item.def;

  if (d.kind === "potion") {
    let heal = d.heal;
    if (p.blessing.id === "isis") heal = Math.floor(heal * 1.5);
    const before = p.hp;
    p.hp = Math.min(p.maxhp, p.hp + heal);
    if (d.maxup) { p.maxhp += d.maxup; p.hp = Math.min(p.maxhp, p.hp + d.maxup); }
    addMsg(`${d.name}を飲んだ。HPが${p.hp - before}回復した。`, "item");
    p.inventory.splice(idx, 1);
  } else if (d.kind === "scroll") {
    if (d.effect === "thunder") {
      let hits = 0;
      const targets = G.enemies.filter((e) => G.visible.has(e.y * MAP_W + e.x));
      for (const e of targets) {
        e.hp -= 25;
        hits++;
        if (e.hp <= 0) killEnemy(e);
      }
      addMsg(hits > 0 ? `雷霆が轟き、${hits}体の敵を撃った!` : "雷霆が轟いたが、敵はいなかった。", "bless");
    } else if (d.effect === "reveal") {
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          if (G.map.tiles[y][x] !== T_WALL) {
            G.explored.add(y * MAP_W + x);
            // 周囲の壁も見える
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
              if (inBounds(x + dx, y + dy)) G.explored.add((y + dy) * MAP_W + (x + dx));
            }
          }
        }
      }
      addMsg("トートの知恵がこの階の全てを明かした。", "bless");
    } else if (d.effect === "rune") {
      p.baseAtk += 1;
      addMsg("ルーンの力が体に刻まれた(攻撃+1)。", "bless");
    }
    p.inventory.splice(idx, 1);
  } else if (d.kind === "weapon") {
    const old = p.weapon;
    p.weapon = item;
    p.inventory.splice(idx, 1);
    if (old) p.inventory.push(old);
    addMsg(`${d.name}を装備した(攻撃+${d.atk})。`, "item");
  } else if (d.kind === "armor") {
    const old = p.armor;
    p.armor = item;
    p.inventory.splice(idx, 1);
    if (old) p.inventory.push(old);
    addMsg(`${d.name}を装備した(防御+${d.def})。`, "item");
  }

  renderInventory();
  // アイテム使用は1ターン消費
  if (G.state === "play" || G.state === "inventory") {
    enemyTurn();
    postTurn();
  }
  render();
}

function dropItem(idx) {
  const p = G.player;
  const item = p.inventory[idx];
  if (!item) return;
  p.inventory.splice(idx, 1);
  addMsg(`${item.def.name}を捨てた。`, "system");
  renderInventory();
  render();
}

// ------------------------------------------------------------
// 敵ターン & AI
// ------------------------------------------------------------

function enemyTurn() {
  const p = G.player;
  if (G.state !== "play" && G.state !== "inventory") return;

  for (const e of G.enemies) {
    const dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.max(Math.abs(dx), Math.abs(dy));

    // プレイヤーの視界内に入ったら目を覚ます
    if (G.visible.has(e.y * MAP_W + e.x) && dist <= FOV_RADIUS + 1) e.awake = true;
    if (!e.awake) {
      if (G.rng() < 0.3) moveEnemyRandom(e);
      continue;
    }

    if (dist <= 1) {
      enemyAttack(e);
      if (G.state === "dead") return;
    } else if (dist <= 12) {
      moveEnemyToward(e, p.x, p.y);
    } else if (G.rng() < 0.5) {
      moveEnemyRandom(e);
    }
  }
}

function enemyBlocked(x, y) {
  if (!isWalkableTile(G.map.tiles, x, y)) return true;
  if (G.player.x === x && G.player.y === y) return true;
  return G.enemies.some((e) => e.x === x && e.y === y);
}

function moveEnemyToward(e, tx, ty) {
  const dx = Math.sign(tx - e.x), dy = Math.sign(ty - e.y);
  const candidates = [];
  if (dx !== 0 && dy !== 0) candidates.push([dx, dy]);
  if (Math.abs(tx - e.x) >= Math.abs(ty - e.y)) {
    if (dx !== 0) candidates.push([dx, 0]);
    if (dy !== 0) candidates.push([0, dy]);
  } else {
    if (dy !== 0) candidates.push([0, dy]);
    if (dx !== 0) candidates.push([dx, 0]);
  }
  for (const [mx, my] of candidates) {
    if (!enemyBlocked(e.x + mx, e.y + my)) {
      e.x += mx; e.y += my;
      return;
    }
  }
}

function moveEnemyRandom(e) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [mx, my] = pick(G.rng, dirs);
  if (!enemyBlocked(e.x + mx, e.y + my)) { e.x += mx; e.y += my; }
}

function enemyAttack(e) {
  const p = G.player;
  if (p.blessing.id === "quetzal" && G.rng() < 0.15) {
    addMsg(`風がうねり、${e.def.name}の攻撃をかわした!`, "bless");
    return;
  }
  const dmg = Math.max(1, e.def.atk - playerDef() + randInt(G.rng, -1, 1));
  p.hp -= dmg;
  addMsg(`${e.def.name}の攻撃!${dmg}のダメージを受けた。`, "hurt");

  if (p.hp <= 0) {
    if (p.hasAnkh) {
      p.hasAnkh = false;
      p.hp = p.maxhp;
      addMsg("アンクが砕け、生命の力が体に戻る…死の淵から蘇った!", "bless");
      return;
    }
    gameOver(e);
  }
}

// ------------------------------------------------------------
// ターン終了処理
// ------------------------------------------------------------

function postTurn() {
  const p = G.player;
  p.turns++;
  if (p.blessing.id === "ra" && p.turns % 8 === 0 && p.hp < p.maxhp && p.hp > 0) {
    p.hp = Math.min(p.maxhp, p.hp + 2);
  }
}

// ------------------------------------------------------------
// 勝敗
// ------------------------------------------------------------

function gameOver(killer) {
  G.state = "dead";
  saveBest("死亡");
  $("death-cause").textContent =
    `第${G.floorIdx + 1}層「${FLOORS[G.floorIdx].name}」にて、${killer.def.name}に倒された。`;
  $("death-stats").textContent = summaryText();
  showOverlay("death-screen");
}

function winGame() {
  G.state = "won";
  saveBest("制覇");
  $("win-stats").textContent = summaryText();
  showOverlay("win-screen");
}

function summaryText() {
  const p = G.player;
  return `到達: 第${G.floorIdx + 1}層 / レベル${p.level} / 討伐数 ${p.kills} / ${p.turns}ターン / 加護: ${p.blessing.name}`;
}

function saveBest(result) {
  try {
    const cur = { result, floor: G.floorIdx + 1, level: G.player.level, kills: G.player.kills, date: new Date().toISOString().slice(0, 10) };
    const prevRaw = localStorage.getItem("mythicabyss_best");
    const prev = prevRaw ? JSON.parse(prevRaw) : null;
    if (!prev || cur.floor > prev.floor || (cur.floor === prev.floor && cur.kills > prev.kills)) {
      localStorage.setItem("mythicabyss_best", JSON.stringify(cur));
    }
  } catch (e) { /* localStorageが使えなくても無視 */ }
}

function loadBest() {
  try {
    const raw = localStorage.getItem("mythicabyss_best");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) { return null; }
}

// ------------------------------------------------------------
// 視界
// ------------------------------------------------------------

function fovRadius() {
  return FOV_RADIUS + (G.player.blessing.id === "odin" ? 1 : 0);
}

function updateFov() {
  G.visible = computeFov(G.map.tiles, G.player.x, G.player.y, fovRadius());
  for (const key of G.visible) G.explored.add(key);
}

// ------------------------------------------------------------
// メッセージログ
// ------------------------------------------------------------

function addMsg(text, cls) {
  G.messages.push({ text, cls: cls || "" });
  if (G.messages.length > 100) G.messages.shift();
  renderLog();
}

function renderLog() {
  const log = $("log");
  const last = G.messages.slice(-6);
  log.innerHTML = "";
  last.forEach((m, i) => {
    const div = document.createElement("div");
    div.className = `msg ${m.cls}` + (i === last.length - 1 ? " latest" : "");
    div.textContent = m.text;
    log.appendChild(div);
  });
  log.scrollTop = log.scrollHeight;
}

// ------------------------------------------------------------
// 描画
// ------------------------------------------------------------

function render() {
  if (!G || !G.map) return;
  const fl = FLOORS[G.floorIdx];

  ctx.fillStyle = "#0a0a10";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${CELL - 2}px "Consolas", "Menlo", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const key = y * MAP_W + x;
      const vis = G.visible.has(key);
      const exp = G.explored.has(key);
      if (!vis && !exp) continue;

      const t = G.map.tiles[y][x];
      const cx = x * CELL + CELL / 2;
      const cy = y * CELL + CELL / 2 + 1;
      ctx.globalAlpha = vis ? 1 : 0.32;

      if (t === T_WALL) {
        ctx.fillStyle = fl.wall;
        ctx.fillText("#", cx, cy);
      } else if (t === T_STAIRS) {
        ctx.fillStyle = G.stairsUnlocked ? fl.accent : "#666";
        ctx.fillText(">", cx, cy);
      } else {
        ctx.fillStyle = fl.floor;
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        ctx.fillStyle = "#4a4a58";
        ctx.fillText("·", cx, cy);
      }
    }
  }

  ctx.globalAlpha = 1;

  // アイテム(視界内のみ)
  for (const it of G.items) {
    if (!G.visible.has(it.y * MAP_W + it.x)) continue;
    ctx.fillStyle = it.def.color;
    ctx.fillText(it.def.ch, it.x * CELL + CELL / 2, it.y * CELL + CELL / 2 + 1);
  }

  // 敵(視界内のみ)
  for (const e of G.enemies) {
    if (!G.visible.has(e.y * MAP_W + e.x)) continue;
    ctx.fillStyle = e.def.color;
    if (e.boss) {
      ctx.font = `bold ${CELL - 1}px "Consolas", "Menlo", monospace`;
      ctx.fillText(e.def.ch, e.x * CELL + CELL / 2, e.y * CELL + CELL / 2 + 1);
      ctx.font = `${CELL - 2}px "Consolas", "Menlo", monospace`;
    } else {
      ctx.fillText(e.def.ch, e.x * CELL + CELL / 2, e.y * CELL + CELL / 2 + 1);
    }
  }

  // プレイヤー
  ctx.fillStyle = "#ffffff";
  ctx.fillText("@", G.player.x * CELL + CELL / 2, G.player.y * CELL + CELL / 2 + 1);

  renderSide();
}

function renderSide() {
  const p = G.player;
  const fl = FLOORS[G.floorIdx];

  $("floor-label").textContent = `第${G.floorIdx + 1}層 ${fl.myth}「${fl.name}」`;
  $("floor-label").style.color = fl.accent;

  const hpPct = Math.max(0, p.hp / p.maxhp * 100);
  $("hp-bar").style.width = hpPct + "%";
  $("hp-bar").style.background = hpPct > 50 ? "#5adf7a" : hpPct > 25 ? "#ffce4a" : "#ff5a5a";
  $("hp-text").textContent = `${Math.max(0, p.hp)} / ${p.maxhp}`;

  $("stat-level").textContent = p.level;
  $("stat-xp").textContent = `${p.xp} / ${p.xpNext}`;
  $("stat-atk").textContent = playerAtk() + (p.blessing.id === "susanoo" && p.hp <= p.maxhp * 0.3 ? " (荒魂)" : "");
  $("stat-def").textContent = playerDef();
  $("stat-weapon").textContent = p.weapon ? p.weapon.def.name : "素手";
  $("stat-armor").textContent = p.armor ? p.armor.def.name : "なし";
  $("stat-blessing").textContent = p.blessing.name;
  $("stat-ankh").style.display = p.hasAnkh ? "block" : "none";
  $("stat-kills").textContent = p.kills;

  // ボス生存表示
  const boss = G.enemies.find((e) => e.boss);
  $("boss-status").textContent = boss ? `階の主: ${boss.def.name}` : "階の主: 討伐済み";
  $("boss-status").style.color = boss ? "#ff8f8f" : "#5adf7a";
}

// ------------------------------------------------------------
// インベントリ UI
// ------------------------------------------------------------

function openInventory() {
  G.state = "inventory";
  renderInventory();
  showOverlay("inventory-screen");
}

function closeInventory() {
  if (G.state === "inventory") G.state = "play";
  hideOverlays();
  render();
}

function renderInventory() {
  const list = $("inv-list");
  list.innerHTML = "";
  const p = G.player;

  if (p.inventory.length === 0) {
    list.innerHTML = '<div class="inv-empty">何も持っていない。</div>';
    return;
  }

  p.inventory.forEach((item, i) => {
    const d = item.def;
    const row = document.createElement("div");
    row.className = "inv-row";

    const glyph = document.createElement("span");
    glyph.className = "inv-glyph";
    glyph.style.color = d.color;
    glyph.textContent = d.ch;

    const info = document.createElement("div");
    info.className = "inv-info";
    info.innerHTML = `<div class="inv-name">${d.name}</div><div class="inv-desc">${d.desc}</div>`;

    const actions = document.createElement("div");
    actions.className = "inv-actions";
    const useBtn = document.createElement("button");
    useBtn.textContent = d.kind === "weapon" || d.kind === "armor" ? "装備" : d.kind === "scroll" ? "読む" : "飲む";
    useBtn.onclick = () => useItem(i);
    const dropBtn = document.createElement("button");
    dropBtn.className = "drop";
    dropBtn.textContent = "捨てる";
    dropBtn.onclick = () => dropItem(i);
    actions.appendChild(useBtn);
    actions.appendChild(dropBtn);

    row.appendChild(glyph);
    row.appendChild(info);
    row.appendChild(actions);
    list.appendChild(row);
  });
}

// ------------------------------------------------------------
// オーバーレイ管理
// ------------------------------------------------------------

function showOverlay(id) {
  $("overlay").style.display = "flex";
  for (const el of document.querySelectorAll(".screen")) el.style.display = "none";
  $(id).style.display = "block";
}

function hideOverlays() {
  $("overlay").style.display = "none";
}

// ------------------------------------------------------------
// タイトル & 加護選択
// ------------------------------------------------------------

function showTitle() {
  const best = loadBest();
  $("best-record").textContent = best
    ? `これまでの最高記録: 第${best.floor}層 ${best.result} (Lv${best.level}, 討伐${best.kills})`
    : "";
  showOverlay("title-screen");
}

function showBlessingSelect() {
  const pool = [...BLESSINGS];
  const chosen = [];
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }

  const wrap = $("blessing-list");
  wrap.innerHTML = "";
  for (const b of chosen) {
    const card = document.createElement("button");
    card.className = "blessing-card";
    card.innerHTML = `<div class="b-name">${b.name}</div><div class="b-myth">— ${b.myth}神話 —</div><div class="b-desc">${b.desc}</div>`;
    card.onclick = () => {
      hideOverlays();
      newGame(b);
    };
    wrap.appendChild(card);
  }
  showOverlay("blessing-screen");
}

// ------------------------------------------------------------
// 入力
// ------------------------------------------------------------

const KEY_ACTIONS = {
  ArrowUp: { type: "move", dx: 0, dy: -1 },
  ArrowDown: { type: "move", dx: 0, dy: 1 },
  ArrowLeft: { type: "move", dx: -1, dy: 0 },
  ArrowRight: { type: "move", dx: 1, dy: 0 },
  w: { type: "move", dx: 0, dy: -1 },
  s: { type: "move", dx: 0, dy: 1 },
  a: { type: "move", dx: -1, dy: 0 },
  d: { type: "move", dx: 1, dy: 0 },
  k: { type: "move", dx: 0, dy: -1 },
  j: { type: "move", dx: 0, dy: 1 },
  h: { type: "move", dx: -1, dy: 0 },
  l: { type: "move", dx: 1, dy: 0 },
  y: { type: "move", dx: -1, dy: -1 },
  u: { type: "move", dx: 1, dy: -1 },
  b: { type: "move", dx: -1, dy: 1 },
  n: { type: "move", dx: 1, dy: 1 },
  ".": { type: "wait" },
  " ": { type: "wait" },
  ">": { type: "stairs" },
  Enter: { type: "stairs" },
  i: { type: "inventory" },
  Escape: { type: "cancel" },
};

document.addEventListener("keydown", (ev) => {
  if (!G) return;
  if (G.state === "dead" || G.state === "won") return;
  const action = KEY_ACTIONS[ev.key];
  if (!action) return;
  ev.preventDefault();
  handleAction(action);
});

// タッチ操作ボタン
for (const btn of document.querySelectorAll("[data-act]")) {
  btn.addEventListener("click", () => {
    const [type, dx, dy] = btn.dataset.act.split(",");
    handleAction({ type, dx: parseInt(dx || 0, 10), dy: parseInt(dy || 0, 10) });
  });
}

$("btn-start").addEventListener("click", showBlessingSelect);
$("btn-retry-death").addEventListener("click", showTitle);
$("btn-retry-win").addEventListener("click", showTitle);
$("btn-inv-close").addEventListener("click", closeInventory);
$("btn-help").addEventListener("click", () => {
  if (!G || G.state === "play") showOverlay("help-screen");
});
$("btn-help-close").addEventListener("click", () => {
  if (G && G.state === "play") hideOverlays();
  else showTitle();
});

// 起動
showTitle();
