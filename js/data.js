"use strict";

// ============================================================
// 神話の深淵 — MYTHIC ABYSS
// 世界の神話データ定義
// ============================================================

// ---- 階層(各階は異なる神話の冥界) ----
const FLOORS = [
  {
    myth: "ギリシャ神話",
    name: "ハデスの冥府",
    desc: "ステュクス川の彼方、死者の王ハデスが統べる暗い国。",
    wall: "#5a5a6e", floor: "#23232e", accent: "#8fa3ff",
    enemies: ["harpy", "satyr", "lamia"],
    boss: "cerberus",
  },
  {
    myth: "北欧神話",
    name: "ヘルヘイム",
    desc: "世界樹の根の下、女神ヘルが治める氷と霧の死者の国。",
    wall: "#4e6a7a", floor: "#1c2830", accent: "#9fd8e8",
    enemies: ["draugr", "frostjotunn", "darkvalkyrie"],
    boss: "fenrir",
  },
  {
    myth: "エジプト神話",
    name: "ドゥアト",
    desc: "太陽神ラーが夜ごと旅する冥界。魂は天秤の審判を受ける。",
    wall: "#8a6d3b", floor: "#2e2416", accent: "#ffd77a",
    enemies: ["mummy", "scarabswarm", "anubisguard"],
    boss: "ammit",
  },
  {
    myth: "日本神話",
    name: "黄泉の国",
    desc: "イザナミが座す常闇の国。黄泉戸喫をした者は戻れない。",
    wall: "#6e4a5a", floor: "#261a20", accent: "#ff9fb8",
    enemies: ["kappa", "oni", "tengu"],
    boss: "orochi",
  },
  {
    myth: "メソポタミア神話",
    name: "イルカルラ",
    desc: "女王エレシュキガルの「帰還なき国」。七つの門が魂を裸にする。",
    wall: "#7a5a3a", floor: "#241c12", accent: "#e8b06a",
    enemies: ["gallu", "scorpionman", "lamashtu"],
    boss: "humbaba",
  },
  {
    myth: "ケルト神話",
    name: "アンヌン",
    desc: "霧の彼方の異界。妖精と亡霊の狩猟団が彷徨う。",
    wall: "#3a6a4a", floor: "#12211a", accent: "#7ae8a0",
    enemies: ["banshee", "dullahan", "puca"],
    boss: "balor",
  },
  {
    myth: "アステカ神話",
    name: "ミクトラン",
    desc: "死者が四年かけて下る九層の冥界。その最深部。",
    wall: "#7a3a3a", floor: "#211212", accent: "#ff8f6a",
    enemies: ["ahuizotl", "tzitzimitl", "nahual"],
    boss: "mictlantecuhtli",
  },
  {
    myth: "原初の混沌",
    name: "深淵の底",
    desc: "あらゆる神話の始まりにして終わり。原初の怪物が眠る場所。",
    wall: "#6a3a7a", floor: "#1c1224", accent: "#d08fff",
    enemies: ["surtr", "chimera", "apepspawn"],
    boss: "typhon",
  },
];

// ---- モンスター ----
const MONSTERS = {
  // 1F ギリシャ
  harpy:        { name: "ハルピュイア", ch: "h", color: "#c8b8ff", hp: 8,  atk: 3,  def: 0, xp: 5,  desc: "女の顔を持つ怪鳥" },
  satyr:        { name: "サテュロス",   ch: "s", color: "#a8d8a0", hp: 10, atk: 3,  def: 1, xp: 6,  desc: "山羊脚の粗野な精霊" },
  lamia:        { name: "ラミア",       ch: "l", color: "#8fe0d0", hp: 12, atk: 4,  def: 1, xp: 8,  desc: "蛇身の女怪" },
  cerberus:     { name: "ケルベロス",   ch: "C", color: "#ff6a6a", hp: 42, atk: 7,  def: 2, xp: 45, boss: true, desc: "冥府の門を守る三つ首の番犬" },
  // 2F 北欧
  draugr:       { name: "ドラウグル",     ch: "d", color: "#a0c8d8", hp: 14, atk: 5,  def: 2, xp: 10, desc: "墳墓から蘇る屍鬼" },
  frostjotunn:  { name: "霜の巨人",       ch: "J", color: "#b8e8ff", hp: 20, atk: 6,  def: 1, xp: 12, desc: "ヨトゥンヘイムの巨人" },
  darkvalkyrie: { name: "堕ちたワルキューレ", ch: "v", color: "#e8e8ff", hp: 16, atk: 7,  def: 2, xp: 14, desc: "主を失った戦乙女" },
  fenrir:       { name: "フェンリル",     ch: "F", color: "#8fb8ff", hp: 62, atk: 10, def: 3, xp: 75, boss: true, desc: "神々をも喰らう魔狼" },
  // 3F エジプト
  mummy:        { name: "ミイラ",           ch: "m", color: "#d8c8a0", hp: 18, atk: 6,  def: 3, xp: 13, desc: "呪いに縛られた亡骸" },
  scarabswarm:  { name: "スカラベの群れ",   ch: "b", color: "#a0a8ff", hp: 10, atk: 8,  def: 0, xp: 12, desc: "聖甲虫の黒い奔流" },
  anubisguard:  { name: "アヌビスの戦士",   ch: "a", color: "#ffd77a", hp: 22, atk: 8,  def: 3, xp: 16, desc: "山犬頭の冥界の衛兵" },
  ammit:        { name: "アメミット",       ch: "A", color: "#ffb84a", hp: 82, atk: 12, def: 4, xp: 105, boss: true, desc: "罪ある魂を喰らう「貪り食う者」" },
  // 4F 日本
  kappa:        { name: "河童",     ch: "k", color: "#8fe08f", hp: 20, atk: 8,  def: 3, xp: 16, desc: "皿の水が力の源" },
  oni:          { name: "鬼",       ch: "o", color: "#ff8f8f", hp: 30, atk: 11, def: 3, xp: 22, desc: "金棒を振るう角持つ荒神" },
  tengu:        { name: "天狗",     ch: "t", color: "#ffb8b8", hp: 24, atk: 10, def: 4, xp: 20, desc: "翼を持つ山の怪" },
  orochi:       { name: "ヤマタノオロチ", ch: "Y", color: "#ff6a8f", hp: 112, atk: 14, def: 5, xp: 150, boss: true, desc: "八つの頭を持つ大蛇" },
  // 5F メソポタミア
  gallu:        { name: "ガルラ悪魔",   ch: "g", color: "#e8b06a", hp: 28, atk: 12, def: 4, xp: 24, desc: "冥界から魂を引き立てる悪鬼" },
  scorpionman:  { name: "サソリ人間",   ch: "q", color: "#ffcf6a", hp: 34, atk: 13, def: 5, xp: 28, desc: "マシュ山の門番ギルタブリル" },
  lamashtu:     { name: "ラマシュトゥ", ch: "L", color: "#ff9f6a", hp: 30, atk: 15, def: 4, xp: 30, desc: "獅子頭の恐るべき女魔神" },
  humbaba:      { name: "フンババ",     ch: "H", color: "#ffaf3a", hp: 142, atk: 17, def: 6, xp: 200, boss: true, desc: "杉の森の守護者、その顔は臓腑のうねり" },
  // 6F ケルト
  banshee:      { name: "バンシー",   ch: "n", color: "#b8ffd8", hp: 30, atk: 15, def: 4, xp: 30, desc: "死を告げる泣き女" },
  dullahan:     { name: "デュラハン", ch: "D", color: "#7ae8a0", hp: 40, atk: 16, def: 6, xp: 36, desc: "首なしの騎士" },
  puca:         { name: "プーカ",     ch: "p", color: "#8fd8b8", hp: 26, atk: 14, def: 5, xp: 28, desc: "姿を変える悪戯妖精" },
  balor:        { name: "バロール",   ch: "B", color: "#4affa0", hp: 172, atk: 20, def: 7, xp: 260, boss: true, desc: "魔眼で全てを滅ぼすフォモール族の王" },
  // 7F アステカ
  ahuizotl:     { name: "アウィツォトル",   ch: "w", color: "#ff8f6a", hp: 38, atk: 18, def: 6, xp: 40, desc: "尾に手を持つ水棲の怪" },
  tzitzimitl:   { name: "ツィツィミトル",   ch: "z", color: "#ffd8b8", hp: 44, atk: 20, def: 6, xp: 46, desc: "星の骸骨の女悪魔" },
  nahual:       { name: "ナワル",           ch: "j", color: "#e8a06a", hp: 36, atk: 19, def: 7, xp: 42, desc: "獣に変身する呪術師" },
  mictlantecuhtli: { name: "ミクトランテクートリ", ch: "M", color: "#ff5a3a", hp: 212, atk: 24, def: 8, xp: 340, boss: true, desc: "骸骨の姿をした死の王" },
  // 8F 混沌
  surtr:        { name: "スルト",           ch: "S", color: "#ff7a3a", hp: 50, atk: 24, def: 8, xp: 60, desc: "終末の日に世界を焼く炎の巨人" },
  chimera:      { name: "キマイラ",         ch: "X", color: "#ffb86a", hp: 46, atk: 23, def: 7, xp: 55, desc: "獅子・山羊・蛇の合成獣" },
  apepspawn:    { name: "アペプの落とし子", ch: "W", color: "#d08fff", hp: 55, atk: 25, def: 8, xp: 65, desc: "太陽を呑まんとする混沌の蛇の眷属" },
  typhon:       { name: "テュポーン",       ch: "T", color: "#ff3a8f", hp: 285, atk: 28, def: 10, xp: 0, boss: true, desc: "百の竜頭を持つ、神々すら恐れた最強最後の怪物" },
};

// ---- アイテム ----
// kind: potion(飲む) / scroll(読む) / weapon(装備) / armor(装備) / artifact(特殊)
// tier: 出現階の目安(1〜8)
const ITEM_DEFS = {
  // 回復
  nectar:    { name: "ネクタル",       kind: "potion", ch: "!", color: "#ffd8a0", heal: 30,  tier: 1, desc: "神々の飲み物。HPを30回復する。" },
  ambrosia:  { name: "アムブロシア",   kind: "potion", ch: "!", color: "#ffef8f", heal: 80,  tier: 4, desc: "神々の食物。HPを80回復する。" },
  soma:      { name: "ソーマ",         kind: "potion", ch: "!", color: "#c8ff8f", heal: 9999, maxup: 5, tier: 6, desc: "インド神話の霊薬。HPを全回復し最大HP+5。" },
  // 巻物
  thunder:   { name: "雷霆の巻物",     kind: "scroll", ch: "?", color: "#8fd8ff", effect: "thunder", tier: 2, desc: "ゼウスの雷。視界内の全ての敵に25ダメージ。" },
  thoth:     { name: "トートの書",     kind: "scroll", ch: "?", color: "#d8b8ff", effect: "reveal",  tier: 1, desc: "知恵の神の書。この階の地図が明らかになる。" },
  rune:      { name: "ルーンの巻物",   kind: "scroll", ch: "?", color: "#ffb8d8", effect: "rune",    tier: 3, desc: "オーディンが得た秘文字。攻撃力が永続+1。" },
  // 武器
  bronzesword: { name: "青銅の剣",       kind: "weapon", ch: "/", color: "#c8a06a", atk: 2,  tier: 1, desc: "英雄時代の武器。攻撃+2。" },
  khopesh:     { name: "ケペシュ",       kind: "weapon", ch: "/", color: "#ffd77a", atk: 4,  tier: 2, desc: "ファラオの湾刀。攻撃+4。" },
  claiomh:     { name: "クラウ・ソラス", kind: "weapon", ch: "/", color: "#a0ffc8", atk: 6,  tier: 3, desc: "ケルトの光の剣。攻撃+6。" },
  kusanagi:    { name: "草薙の剣",       kind: "weapon", ch: "/", color: "#ff9fb8", atk: 8,  tier: 5, desc: "オロチの尾から出た神剣。攻撃+8。" },
  gungnir:     { name: "グングニル",     kind: "weapon", ch: "/", color: "#8fb8ff", atk: 11, tier: 6, desc: "必ず標的を貫くオーディンの槍。攻撃+11。" },
  mjolnir:     { name: "ミョルニル",     kind: "weapon", ch: "/", color: "#ffef8f", atk: 14, tier: 7, desc: "トールの雷槌。攻撃+14。" },
  // 防具
  leather:   { name: "革の鎧",             kind: "armor", ch: "[", color: "#b89068", def: 1,  tier: 1, desc: "旅人の装い。防御+1。" },
  bronzearm: { name: "青銅の鎧",           kind: "armor", ch: "[", color: "#c8a06a", def: 3,  tier: 2, desc: "重装歩兵の鎧。防御+3。" },
  nemea:     { name: "ネメアの獅子の毛皮", kind: "armor", ch: "[", color: "#ffcf8f", def: 5,  tier: 4, desc: "刃を通さぬ毛皮。防御+5。" },
  yata:      { name: "八咫鏡",             kind: "armor", ch: "[", color: "#ffe8c8", def: 7,  tier: 6, desc: "天照大神を映した神鏡。防御+7。" },
  aegis:     { name: "イージスの盾",       kind: "armor", ch: "[", color: "#d8e8ff", def: 10, tier: 7, desc: "ゼウスとアテナの神盾。防御+10。" },
  // 宝物
  ankh:      { name: "アンク",         kind: "artifact", ch: "*", color: "#ffd8ff", effect: "revive", tier: 3, desc: "生命の鍵。死んでも一度だけ蘇る。(所持効果)" },
  magatama:  { name: "翡翠の勾玉",     kind: "artifact", ch: "*", color: "#8fffc8", effect: "maxhp15", tier: 2, desc: "拾うと最大HP+15。" },
  apple:     { name: "イズンの黄金の林檎", kind: "artifact", ch: "*", color: "#ffef6a", effect: "apple", tier: 5, desc: "若返りの林檎。拾うと最大HP+10、全回復。" },
};

// ---- 神々の加護(開始時に3つ提示、1つ選択) ----
const BLESSINGS = [
  { id: "zeus",     name: "ゼウスの加護",           myth: "ギリシャ", desc: "攻撃時、20%で雷が落ち+8ダメージ。" },
  { id: "odin",     name: "オーディンの加護",       myth: "北欧",     desc: "獲得経験値+30%、視界+1。" },
  { id: "ra",       name: "ラーの加護",             myth: "エジプト", desc: "8ターンごとにHPが2回復する。" },
  { id: "amaterasu",name: "アマテラスの加護",       myth: "日本",     desc: "クリティカル率+12%(ダメージ2倍)。" },
  { id: "thor",     name: "トールの加護",           myth: "北欧",     desc: "攻撃力+3。" },
  { id: "isis",     name: "イシスの加護",           myth: "エジプト", desc: "最大HP+12。回復薬の効果+50%。" },
  { id: "quetzal",  name: "ケツァルコアトルの加護", myth: "アステカ", desc: "風の守り。15%で敵の攻撃を回避する。" },
  { id: "brigid",   name: "ブリギッドの加護",       myth: "ケルト",   desc: "炎と鍛冶の女神。攻撃力+1、防御+2。" },
  { id: "susanoo",  name: "スサノオの加護",         myth: "日本",     desc: "HPが30%以下のとき攻撃力+6。" },
];
