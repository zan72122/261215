// 共通の寸法・テンポ・音階
export const TILE = 1.0;
export const COLS = 10;
export const ROWS = 6;
export const X0 = -COLS * TILE / 2;      // 楽譜床の左端
export const Z0 = -ROWS * TILE / 2;      // 楽譜床の奥端
export const BEAT = 0.75;                // タイル1枚 = 1拍
export const SPEED = TILE / BEAT;        // 歩く速さ (m/s)
export const WALL_Z = Z0 - 1.7;          // 奥の壁（ガラス面）
export const GATE_X = -6.45;             // 到着口の中心
export const GATE_W = 2.5;
export const GATE_H = 2.55;
export const X_END = 12.5;               // ここまで歩いたら退場
export const Z_SPAWN = WALL_Z - 4.8;     // 到着口の奥（見えない所）で出現

// 溝の本数（0: つるつる, 1: ひろい, 2: ふつう, 3: こまかい）
export const GROOVES = [0, 1, 2, 4];
export const NSTATES = 4;

export const laneZ = (r) => Z0 + (r + 0.5) * TILE;
export const colX = (c) => X0 + (c + 0.5) * TILE;

// 琉球音階（ド ミ ファ ソ シ）
const RYUKYU = [0, 4, 5, 7, 11];
export function degreeToSemi(d) {
  const o = Math.floor(d / 5);
  return o * 12 + RYUKYU[((d % 5) + 5) % 5];
}
// 奥の列ほど高い音。溝がこまかいほど高い音。
// 列の音はどれも ド・ミ・ソ・シ のどれかになるように選んである（同時に鳴っても濁らない）
export const LANE_DEG = [8, 6, 5, 3, 1, 0];
export const STATE_DEG = [0, 0, 3, 5];
export const BASE_MIDI = 60;
export function noteFor(r, state) {
  return BASE_MIDI + degreeToSemi(LANE_DEG[r] + STATE_DEG[state]);
}

// タイルの色（sRGB）
export const TILE_COLORS = [
  { base: '#EEE8DC', groove: '#B9B0A0', glow: '#FFF4D8' },  // つるつる（大理石）
  { base: '#D88E6E', groove: '#7E4430', glow: '#FF9A6C' },  // ひろい溝（赤瓦色）
  { base: '#E8C56B', groove: '#8E6C22', glow: '#FFD45E' },  // ふつうの溝（砂浜色）
  { base: '#69BCC5', groove: '#246A72', glow: '#7FF2FF' },  // こまかい溝（海の色）
];

// はじめの床（0..3）。奥の列が r=0。
export const DEFAULT_FLOOR = [
  [0, 0, 3, 0, 0, 0, 3, 0, 2, 0],
  [0, 2, 0, 0, 2, 0, 0, 2, 0, 0],
  [1, 0, 0, 1, 0, 0, 1, 0, 0, 3],
  [0, 0, 2, 0, 0, 0, 0, 0, 2, 0],
  [0, 1, 0, 0, 0, 1, 0, 0, 0, 0],
  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
];
