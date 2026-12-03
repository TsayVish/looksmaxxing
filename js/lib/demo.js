// A synthetic face used for the hero tracing and the sample report.
// Coordinates are in a 1000 x 1060 space and use the same landmark indices
// as the real model, so every measurement and drawing path is shared.

export const DEMO_SIZE = { width: 1000, height: 1060 };

const R = {}; // subject's right side (image left) + midline

function q(a, c, b, t) { // quadratic bezier
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}
function along(ids, a, c, b) {
  ids.forEach((id, i) => { R[id] = q(a, c, b, i / (ids.length - 1)); });
}

// Midline (approx. 4.44 px per mm; trichion would sit near y=120)
Object.assign(R, {
  10: [500, 190], 9: [500, 390], 168: [500, 418], 6: [500, 470], 197: [500, 520], 195: [500, 565],
  5: [500, 600], 4: [500, 622], 1: [500, 636], 2: [500, 655], 0: [500, 722], 13: [500, 758],
  14: [500, 762], 17: [500, 806], 152: [500, 922],
});

// Face oval, image-left side, chin upward
Object.assign(R, {
  148: [455, 918], 176: [410, 904], 149: [370, 884], 150: [335, 862], 136: [305, 834],
  172: [282, 800], 58: [262, 745], 132: [240, 680], 93: [220, 606], 234: [202, 520], 127: [203, 448],
  162: [214, 378], 21: [240, 320], 54: [272, 270], 103: [318, 232], 67: [372, 208], 109: [434, 194],
});

// Eye (outer 33 -> inner 133), lids as curves
const eo = [293, 448], ei = [427, 456];
along([33, 246, 161, 160, 159, 158, 157, 173, 133], eo, [358, 412], ei);
along([133, 155, 154, 153, 145, 144, 163, 7, 33], ei, [362, 490], eo);
R[468] = [360, 452];

// Brow
Object.assign(R, { 70: [272, 415], 63: [300, 396], 105: [340, 386], 66: [385, 390], 107: [428, 404] });

// Nose base
Object.assign(R, { 49: [436, 606], 129: [424, 638], 98: [446, 652], 97: [472, 657] });

// Lips
Object.assign(R, {
  61: [389, 762], 185: [408, 748], 40: [432, 734], 39: [458, 724], 37: [482, 720],
  146: [406, 778], 91: [428, 792], 181: [452, 802], 84: [478, 806],
  78: [400, 761], 191: [420, 758], 80: [442, 755], 81: [462, 754], 82: [484, 756],
  95: [420, 765], 88: [442, 767], 178: [462, 766], 87: [484, 764],
});

const MIRROR = {
  33: 263, 246: 466, 161: 388, 160: 387, 159: 386, 158: 385, 157: 384, 173: 398, 133: 362,
  155: 382, 154: 381, 153: 380, 145: 374, 144: 373, 163: 390, 7: 249, 468: 473,
  70: 300, 63: 293, 105: 334, 66: 296, 107: 336,
  49: 279, 129: 358, 98: 327, 97: 326,
  61: 291, 185: 409, 40: 270, 39: 269, 37: 267, 146: 375, 91: 321, 181: 405, 84: 314,
  78: 308, 191: 415, 80: 310, 81: 311, 82: 312, 95: 324, 88: 318, 178: 402, 87: 317,
  148: 377, 176: 400, 149: 378, 150: 379, 136: 365, 172: 397, 58: 288, 132: 361, 93: 323,
  234: 454, 127: 356, 162: 389, 21: 251, 54: 284, 103: 332, 67: 297, 109: 338,
};

// Small, deterministic asymmetry so the sample reads like a real face.
function jitter(id) {
  const s = Math.sin(id * 12.9898) * 43758.5453;
  return (s - Math.floor(s)) - 0.5;
}

export function demoPoints() {
  const p = {};
  for (const [id, v] of Object.entries(R)) p[id] = [v[0], v[1], 0];
  for (const [r, l] of Object.entries(MIRROR)) {
    const v = R[r];
    // Coherent asymmetry: the left side sits slightly higher and wider, as is common.
    p[l] = [1000 - v[0] + 7 + (v[1] - 520) * 0.018 + jitter(+l) * 3, v[1] - 6 + (v[0] - 500) * -0.012 + jitter(+l + 7) * 3, 0];
  }
  return p;
}

export const DEMO_INTAKE = {
  name: 'Sample',
  sex: 'female',
  age: '25-34',
  ancestry: 'Prefer not to say',
  goals: ['skin', 'eyes', 'jaw', 'hair'],
  effort: 'medium',
  budget: 'moderate',
};
