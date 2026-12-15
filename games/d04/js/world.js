// 図工室のワールド定数（JS と GLSL で共有）
'use strict';
var W = {
  // 窓（壁 z=0 の平面上、単位 m）
  WX0: -4.2, WX1: 4.2, WY0: 0.85, WY1: 3.0,
  PANE: 1.4, BARW: 0.024,          // 縦のサッシ
  TBARY: 2.485, TBARW: 0.036,      // 欄間との横桟
  ROOM_X0: -5.6, ROOM_X1: 5.6, ROOM_Z1: 11.0, ROOM_H: 3.3,
  // 作業机
  DESK_C: [0.85, 0.0, 3.72], DESK_W: 1.8, DESK_D: 1.05, DESK_TOP: 0.72, DESK_T: 0.045,
  // ボンドのシート（机の上の矩形）
  SHEET_O: [0.45, 0.72, 3.45], SHEET_W: 0.8, SHEET_D: 0.5,
  GLUE_MAX: 0.004,                 // 高さテクスチャ 1.0 = 4mm
  GW: 640, GH: 400,                // 高さ場の解像度
  IW: 1280, IH: 800,               // 埋め込み物テクスチャ
  // 窓に貼ったシートの光（デカール）
  DEC_X0: -4.2, DEC_Y0: 0.85, DEC_WM: 5.6, DEC_HM: 1.4, DEC_W: 2048, DEC_H: 512,
  // 机の跡テクスチャ
  TR_W: 1024, TR_H: 512,
  NBOX: 12
};
W.DESK_X0 = W.DESK_C[0] - W.DESK_W / 2;
W.DESK_Z0 = W.DESK_C[2] - W.DESK_D / 2;
W.SHEET_C = [W.SHEET_O[0] + W.SHEET_W / 2, W.DESK_TOP, W.SHEET_O[2] + W.SHEET_D / 2];
