// Turns landmark points into measurements, ranges and plain-language readings.
import { IDX, PAIRS, MIDLINE } from './landmarks.js';

const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Rotates every point so the pupil line is horizontal. */
export function align(points) {
  const r = points[IDX.rPupil], l = points[IDX.lPupil];
  const ang = Math.atan2(l[1] - r[1], l[0] - r[0]);
  const c = mid(r, l), cos = Math.cos(-ang), sin = Math.sin(-ang);
  const out = {};
  for (const [k, p] of Object.entries(points)) {
    const x = p[0] - c[0], y = p[1] - c[1];
    out[k] = [c[0] + x * cos - y * sin, c[1] + x * sin + y * cos, p[2] || 0];
  }
  return { points: out, roll: (ang * 180) / Math.PI };
}

export const REGIONS = [
  { id: 'proportions', name: 'Proportions', blurb: 'How the face divides vertically and horizontally.' },
  { id: 'eyes', name: 'Eyes and brows', blurb: 'Shape, spacing and the frame around the eyes.' },
  { id: 'nose', name: 'Nose', blurb: 'Width relative to the features around it.' },
  { id: 'mouth', name: 'Lips and mouth', blurb: 'Lip balance and mouth width.' },
  { id: 'lower', name: 'Jaw and chin', blurb: 'The lower third and its taper.' },
  { id: 'symmetry', name: 'Symmetry', blurb: 'How closely the two sides mirror each other.' },
];

// Typical ranges are population approximations from photo-based anthropometry.
// [female, male]; a single pair applies to everyone.
const RANGES = {
  upperThird: [0.9, 1.12], lowerThird: [0.95, 1.12], fwhr: [[1.75, 2.05], [1.85, 2.15]],
  faceRatio: [[1.3, 1.46], [1.27, 1.42]], eyeFifth: [0.92, 1.1], ipd: [0.44, 0.49],
  intercanthal: [0.95, 1.18], canthal: [[2, 8], [0, 6]], eyeAspect: [[0.28, 0.38], [0.25, 0.34]],
  brow: [[0.46, 0.7], [0.3, 0.5]], noseWidth: [[0.92, 1.1], [0.98, 1.2]], mouthNose: [1.4, 1.7],
  mouthIpd: [0.74, 0.92], lipRatio: [[1.3, 1.8], [1.25, 1.75]], chinPhiltrum: [[1.55, 2.1], [1.7, 2.3]],
  midface: [0.95, 1.1], jaw: [[0.72, 0.82], [0.77, 0.88]], symmetry: [92, 100],
};

function range(id, sex) {
  const r = RANGES[id];
  return Array.isArray(r[0]) ? r[sex === 'male' ? 1 : 0] : r;
}

/** Computes every measurement. `raw` are pixel points as detected; sex tunes the ranges. */
export function analyze(raw, sex = 'female') {
  const { points: P, roll } = align(raw);
  const g = (i) => P[i];
  const R = (i) => raw[i];

  const bizyg = d(g(IDX.rZyg), g(IDX.lZyg));
  const ipd = d(g(IDX.rPupil), g(IDX.lPupil));
  const rEyeW = d(g(IDX.rEyeOut), g(IDX.rEyeIn));
  const lEyeW = d(g(IDX.lEyeOut), g(IDX.lEyeIn));
  const eyeW = (rEyeW + lEyeW) / 2;
  const intercanthal = d(g(IDX.rEyeIn), g(IDX.lEyeIn));
  const y = (i) => g(i)[1];

  // Vertical thirds. The mesh stops short of the hairline, so trichion is
  // extrapolated from the forehead point; the upper third is an estimate.
  const trichionY = y(IDX.glabella) - (y(IDX.glabella) - y(IDX.forehead)) * 1.35;
  const upper = y(IDX.glabella) - trichionY;
  const middle = y(IDX.subnasale) - y(IDX.glabella);
  const lower = y(IDX.menton) - y(IDX.subnasale);

  const lidTop = (y(IDX.rEyeTop) + y(IDX.lEyeTop)) / 2;
  const fwhr = bizyg / (y(IDX.lipTop) - lidTop);
  const faceRatio = (y(IDX.menton) - trichionY) / bizyg;

  // Canthal tilt: inner to outer corner against the pupil line (positive = outer corner higher)
  const tilt = (out, inn, side) => {
    const dx = side === 'r' ? inn[0] - out[0] : out[0] - inn[0];
    return (Math.atan2(inn[1] - out[1], Math.abs(dx)) * 180) / Math.PI;
  };
  const canthal = (tilt(g(IDX.rEyeOut), g(IDX.rEyeIn), 'r') + tilt(g(IDX.lEyeOut), g(IDX.lEyeIn), 'l')) / 2;

  const eyeH = (d(g(IDX.rEyeTop), g(IDX.rEyeBot)) + d(g(IDX.lEyeTop), g(IDX.lEyeBot))) / 2;
  const brow = ((y(IDX.rPupil) - y(IDX.rBrowPeak)) + (y(IDX.lPupil) - y(IDX.lBrowPeak))) / 2 / eyeW;
  const noseW = d(g(IDX.rAlar), g(IDX.lAlar));
  const mouthW = d(g(IDX.mouthR), g(IDX.mouthL));
  const upperLip = y(IDX.stomionU) - y(IDX.lipTop);
  const lowerLip = y(IDX.lipBottom) - y(IDX.stomionL);
  const philtrum = y(IDX.lipTop) - y(IDX.subnasale);
  const chin = y(IDX.menton) - y(IDX.lipBottom);
  const pupilY = (y(IDX.rPupil) + y(IDX.lPupil)) / 2;
  const jawW = d(g(IDX.rGon), g(IDX.lGon));

  // Symmetry: reflect each left point over the fitted midline
  const midX = MIDLINE.reduce((s, i) => s + g(i)[0], 0) / MIDLINE.length;
  const devs = PAIRS.filter(([a, b]) => P[a] && P[b]).map(([a, b]) => {
    const ra = g(a), lb = g(b);
    const refl = [2 * midX - lb[0], lb[1]];
    return { a, b, dev: d(ra, refl) / bizyg };
  });
  const meanDev = devs.reduce((s, v) => s + v.dev, 0) / devs.length;
  const symmetry = clamp(100 - meanDev * 100 * 2.2, 0, 100);

  // Drawing helpers in raw (unrotated) space
  const ru = (() => { const a = R(IDX.rPupil), b = R(IDX.lPupil); const L = d(a, b); return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; })();
  const across = (p, half) => [[p[0] - ru[0] * half, p[1] - ru[1] * half], [p[0] + ru[0] * half, p[1] + ru[1] * half]];
  const rawBiz = d(R(IDX.rZyg), R(IDX.lZyg));
  const rawTrichion = (() => { const gl = R(IDX.glabella), fh = R(IDX.forehead); return [gl[0] + (fh[0] - gl[0]) * 1.35, gl[1] + (fh[1] - gl[1]) * 1.35]; })();
  const seg = (a, b, kind = 'm') => ({ a, b, kind });
  const hl = (p, k = 0.62) => { const [a, b] = across(p, rawBiz * k); return seg(a, b, 'guide'); };

  const sex2 = sex === 'male' ? 'male' : 'female';
  const M = [];
  const add = (o) => {
    const [lo, hi] = range(o.id, sex2);
    const w = hi - lo;
    const status = o.value >= lo && o.value <= hi ? 'within' : (o.value >= lo - w * 0.4 && o.value <= hi + w * 0.4 ? 'near' : 'outside');
    const centre = (lo + hi) / 2;
    const closeness = 1 - Math.min(1, Math.abs(o.value - centre) / (w * 1.4));
    M.push({ ...o, range: [lo, hi], status, closeness, direction: o.value < lo ? 'low' : o.value > hi ? 'high' : 'mid' });
  };

  add({
    id: 'lowerThird', region: 'proportions', name: 'Lower to middle third', value: lower / middle, digits: 2, unit: '×',
    what: 'Height from the base of the nose to the chin, compared with brow to nose base. Classical proportion treats the two as equal.',
    low: 'A shorter lower third. It often reads as softer and more youthful; a longer chin line or beard can balance it.',
    high: 'A longer lower third. Fuller styling at the sides and a fringe or volume up top can visually rebalance it.',
    mid: 'Your middle and lower thirds are close to equal, the classic balanced split.',
    kind: 'structural', focus: [9, 2, 152, 234, 454],
    marks: [hl(R(IDX.glabella)), hl(R(IDX.subnasale)), hl(R(IDX.menton)), seg(R(IDX.glabella), R(IDX.subnasale)), seg(R(IDX.subnasale), R(IDX.menton))],
  });
  add({
    id: 'upperThird', region: 'proportions', name: 'Upper to middle third', value: upper / middle, digits: 2, unit: '×', estimated: true,
    what: 'Forehead height compared with the middle third. The hairline is estimated, since landmarks stop at the upper forehead.',
    low: 'A shorter forehead. Hairstyles with height and an off-the-face line open it up.',
    high: 'A taller forehead. Side-swept fringes and texture at the hairline shorten it visually.',
    mid: 'Your forehead height is in balance with the middle of your face.',
    kind: 'soft', focus: [10, 9, 2, 234, 454],
    marks: [hl(rawTrichion), hl(R(IDX.glabella)), hl(R(IDX.subnasale)), seg(rawTrichion, R(IDX.glabella)), seg(R(IDX.glabella), R(IDX.subnasale))],
  });
  add({
    id: 'fwhr', region: 'proportions', name: 'Width-to-height ratio', value: fwhr, digits: 2, unit: '',
    what: 'Cheekbone width divided by the height from the upper lip to the upper eyelids, a common measure of facial compactness.',
    low: 'A narrower, longer midface. Styling that adds width at the cheekbones, like side volume in the hair, balances it.',
    high: 'A broad, compact midface, often read as strong. Vertical lines in hair and eyewear lengthen it.',
    mid: 'Your midface width and height are well matched.',
    kind: 'structural', focus: [234, 454, 159, 0],
    marks: [seg(R(IDX.rZyg), R(IDX.lZyg)), hl(R(IDX.rEyeTop), 0.5), hl(R(IDX.lipTop), 0.5)],
  });
  add({
    id: 'faceRatio', region: 'proportions', name: 'Face length to width', value: faceRatio, digits: 2, unit: '',
    what: 'Overall face length from estimated hairline to chin, divided by cheekbone width. It defines your face shape.',
    low: 'A rounder or wider face shape. Height in the hair and angular frames add length.',
    high: 'A longer, oval-to-oblong face shape. Width at the sides of the hair and rounder frames balance length.',
    mid: 'A balanced oval face shape, which suits most hairstyles and frames.',
    kind: 'structural', focus: [10, 152, 234, 454],
    marks: [seg(rawTrichion, R(IDX.menton)), seg(R(IDX.rZyg), R(IDX.lZyg))],
  });
  add({
    id: 'eyeFifth', region: 'proportions', name: 'Eye width to face fifth', value: eyeW / (bizyg / 5), digits: 2, unit: '×',
    what: 'The face is classically five eye-widths across. This compares your eye width with one fifth of your cheekbone width.',
    low: 'Eyes are a little narrow for the face width. Brow shaping and lash definition extend the eye horizontally.',
    high: 'Eyes are wide relative to the face, a feature often read as open and expressive.',
    mid: 'Your eye width fits the rule of fifths closely.',
    kind: 'structural', focus: [33, 133, 362, 263, 234, 454],
    marks: [seg(R(IDX.rEyeOut), R(IDX.rEyeIn)), seg(R(IDX.lEyeIn), R(IDX.lEyeOut)), seg(R(IDX.rEyeIn), R(IDX.lEyeIn), 'guide'), seg(R(IDX.rZyg), R(IDX.rEyeOut), 'guide'), seg(R(IDX.lEyeOut), R(IDX.lZyg), 'guide')],
  });
  add({
    id: 'ipd', region: 'eyes', name: 'Eye spacing', value: ipd / bizyg, digits: 3, unit: '',
    what: 'Distance between pupils as a share of cheekbone width.',
    low: 'Closer-set eyes. Lighter brow heads and keeping the inner brow tidy open the space between them.',
    high: 'Wider-set eyes. Fuller brow heads and a defined nose bridge draw focus inward.',
    mid: 'Your eye spacing sits in the typical range for your face width.',
    kind: 'structural', focus: [468, 473, 234, 454],
    marks: [seg(R(IDX.rPupil), R(IDX.lPupil)), seg(R(IDX.rZyg), R(IDX.lZyg), 'guide')],
  });
  add({
    id: 'intercanthal', region: 'eyes', name: 'Inner eye gap', value: intercanthal / eyeW, digits: 2, unit: '×',
    what: 'The gap between the inner eye corners compared with the width of one eye. Ideally about one eye width.',
    low: 'A narrower gap. Light inner-corner highlights and brow heads set slightly apart widen it visually.',
    high: 'A wider gap. Brow heads placed closer and a slightly darker inner lash line narrow it visually.',
    mid: 'The space between your eyes is close to one eye width.',
    kind: 'structural', focus: [33, 133, 362, 263],
    marks: [seg(R(IDX.rEyeIn), R(IDX.lEyeIn)), seg(R(IDX.rEyeOut), R(IDX.rEyeIn), 'guide'), seg(R(IDX.lEyeIn), R(IDX.lEyeOut), 'guide')],
  });
  add({
    id: 'canthal', region: 'eyes', name: 'Canthal tilt', value: canthal, digits: 1, unit: '°',
    what: 'The angle from the inner to the outer eye corner. A small upward tilt is most common.',
    low: 'A neutral or downturned tilt, which can read as tired. Lifting the brow tail and upswept liner raise it visually.',
    high: 'A pronounced upward tilt, a striking feature. Softer, straighter liner keeps it balanced.',
    mid: 'A gentle upward tilt in the most common range.',
    kind: 'structural', focus: [33, 133, 362, 263, 105, 334],
    marks: [seg(R(IDX.rEyeIn), R(IDX.rEyeOut)), seg(R(IDX.lEyeIn), R(IDX.lEyeOut)), hl(R(IDX.rEyeIn), 0.22), hl(R(IDX.lEyeIn), 0.22)],
  });
  add({
    id: 'eyeAspect', region: 'eyes', name: 'Eye openness', value: eyeH / eyeW, digits: 2, unit: '',
    what: 'Visible eye height divided by eye width, in a relaxed expression.',
    low: 'Narrower, almond-shaped eyes. Sleep, allergy control and reducing puffiness keep them at their most open.',
    high: 'Rounder, more open eyes. Horizontal liner elongates them if you want a sleeker shape.',
    mid: 'A balanced almond shape.',
    kind: 'mixed', focus: [33, 133, 159, 145, 362, 263],
    marks: [seg(R(IDX.rEyeTop), R(IDX.rEyeBot)), seg(R(IDX.lEyeTop), R(IDX.lEyeBot)), seg(R(IDX.rEyeOut), R(IDX.rEyeIn), 'guide'), seg(R(IDX.lEyeIn), R(IDX.lEyeOut), 'guide')],
  });
  add({
    id: 'brow', region: 'eyes', name: 'Brow height', value: brow, digits: 2, unit: '×',
    what: 'Height of the brow peak above the pupil, relative to eye width. Typical ranges differ by sex.',
    low: 'Low-set brows. Tidying underneath and keeping the tail lifted opens the eye area.',
    high: 'High-set brows. Filling the lower edge and a softer arch bring them closer to the eye.',
    mid: 'Your brows sit at a flattering height above the eye.',
    kind: 'soft', focus: [70, 105, 107, 300, 334, 336, 468, 473],
    marks: [seg(R(IDX.rPupil), [R(IDX.rPupil)[0], R(IDX.rBrowPeak)[1]]), seg(R(IDX.lPupil), [R(IDX.lPupil)[0], R(IDX.lBrowPeak)[1]]), hl(R(IDX.rBrowPeak), 0.2), hl(R(IDX.lBrowPeak), 0.2)],
  });
  add({
    id: 'noseWidth', region: 'nose', name: 'Nose width to eye gap', value: noseW / intercanthal, digits: 2, unit: '×',
    what: 'Width across the nostrils compared with the gap between the inner eye corners. They are often about equal.',
    low: 'A narrow nose relative to the eyes, often read as refined.',
    high: 'A wider nose base. Contouring along the sides and fuller brows rebalance the midface.',
    mid: 'Your nose width lines up with your inner eye corners.',
    kind: 'structural', focus: [129, 358, 133, 362, 1],
    marks: [seg(R(IDX.rAlar), R(IDX.lAlar)), seg(R(IDX.rEyeIn), R(IDX.lEyeIn)), seg(R(IDX.rEyeIn), R(IDX.rAlar), 'guide'), seg(R(IDX.lEyeIn), R(IDX.lAlar), 'guide')],
  });
  add({
    id: 'mouthNose', region: 'mouth', name: 'Mouth to nose width', value: mouthW / noseW, digits: 2, unit: '×',
    what: 'Mouth width divided by nose width. Around 1.5 to 1.6 is common.',
    low: 'A narrower mouth relative to the nose. Defining the lip corners widens the mouth visually.',
    high: 'A wide mouth relative to the nose, which reads as expressive.',
    mid: 'Mouth and nose widths are in proportion.',
    kind: 'structural', focus: [61, 291, 129, 358],
    marks: [seg(R(IDX.mouthR), R(IDX.mouthL)), seg(R(IDX.rAlar), R(IDX.lAlar))],
  });
  add({
    id: 'mouthIpd', region: 'mouth', name: 'Mouth width to pupils', value: mouthW / ipd, digits: 2, unit: '×',
    what: 'Mouth width compared with the distance between pupils. Mouth corners usually fall just inside the pupils.',
    low: 'A compact mouth. Lip definition at the corners adds width.',
    high: 'A wide mouth relative to the eyes.',
    mid: 'Your mouth corners fall in the typical place beneath the eyes.',
    kind: 'structural', focus: [61, 291, 468, 473],
    marks: [seg(R(IDX.mouthR), R(IDX.mouthL)), seg(R(IDX.rPupil), R(IDX.lPupil)), seg(R(IDX.rPupil), R(IDX.mouthR), 'guide'), seg(R(IDX.lPupil), R(IDX.mouthL), 'guide')],
  });
  add({
    id: 'lipRatio', region: 'mouth', name: 'Lower to upper lip', value: lowerLip / upperLip, digits: 2, unit: '×',
    what: 'Lower lip height divided by upper lip height, with the mouth closed.',
    low: 'A fuller upper lip relative to the lower. Lip care and hydration keep both at their fullest.',
    high: 'A noticeably fuller lower lip. Defining the upper lip line balances the pair.',
    mid: 'Your lips are in a balanced proportion.',
    kind: 'mixed', focus: [61, 291, 0, 17],
    marks: [seg(R(IDX.lipTop), R(IDX.stomionU)), seg(R(IDX.stomionL), R(IDX.lipBottom))],
  });
  add({
    id: 'chinPhiltrum', region: 'lower', name: 'Chin to philtrum', value: chin / philtrum, digits: 2, unit: '×',
    what: 'Height from the lower lip to the chin, divided by the height from the nose base to the upper lip.',
    low: 'A shorter chin relative to the philtrum. A beard shaped to extend the chin, or posture work, helps.',
    high: 'A long chin relative to the philtrum, often read as strong.',
    mid: 'The lower face is well balanced.',
    kind: 'mixed', focus: [2, 0, 17, 152, 61, 291],
    marks: [seg(R(IDX.subnasale), R(IDX.lipTop)), seg(R(IDX.lipBottom), R(IDX.menton))],
  });
  add({
    id: 'midface', region: 'proportions', name: 'Midface ratio', value: ipd / (y(IDX.lipTop) - pupilY), digits: 2, unit: '×',
    what: 'Distance between pupils divided by the height from the pupils to the upper lip. Higher values mean a more compact midface.',
    low: 'A longer midface. Fuller cheeks and a defined upper lip shorten it visually.',
    high: 'A very compact midface.',
    mid: 'A compact, balanced midface.',
    kind: 'structural', focus: [468, 473, 0, 2],
    marks: [seg(R(IDX.rPupil), R(IDX.lPupil)), seg(mid(R(IDX.rPupil), R(IDX.lPupil)), R(IDX.lipTop))],
  });
  add({
    id: 'jaw', region: 'lower', name: 'Jaw to cheekbone width', value: jawW / bizyg, digits: 2, unit: '×',
    what: 'Jaw width at the angles divided by cheekbone width. It sets how much the face tapers.',
    low: 'A tapered, heart-shaped lower face. Reducing facial fat and chewing posture habits sharpen the jawline.',
    high: 'A wide, square jaw. Softer styling around the jaw balances it if you want less width.',
    mid: 'A balanced taper from cheekbones to jaw.',
    kind: 'mixed', focus: [172, 397, 234, 454, 152],
    marks: [seg(R(IDX.rGon), R(IDX.lGon)), seg(R(IDX.rZyg), R(IDX.lZyg)), seg(R(IDX.rZyg), R(IDX.rGon), 'guide'), seg(R(IDX.lZyg), R(IDX.lGon), 'guide')],
  });
  add({
    id: 'symmetry', region: 'symmetry', name: 'Bilateral symmetry', value: symmetry, digits: 0, unit: '%',
    what: 'How closely mirrored points on each side match after reflecting across the midline. No face is perfectly symmetric.',
    low: 'More asymmetry than typical. Head tilt and expression affect this, so retake in neutral light to confirm. Sleeping on one side and chewing on one side can contribute.',
    high: 'Highly symmetric.',
    mid: 'Your face is in the typical symmetry range.',
    kind: 'mixed', focus: [234, 454, 10, 152],
    marks: [seg(R(10), R(152), 'guide')],
  });

  return {
    metrics: M,
    symmetryDetail: devs.map((v) => ({ ...v, pa: raw[v.a], pb: raw[v.b] })),
    roll,
    summary: summarize(M),
  };
}

function summarize(M) {
  const within = M.filter((m) => m.status === 'within').length;
  const strengths = [...M].filter((m) => m.status === 'within').sort((a, b) => b.closeness - a.closeness).slice(0, 4);
  const potential = [...M].filter((m) => m.status !== 'within' && m.kind !== 'structural').sort((a, b) => a.closeness - b.closeness)
    .concat([...M].filter((m) => m.status !== 'within' && m.kind === 'structural').sort((a, b) => a.closeness - b.closeness)).slice(0, 4);
  return { within, total: M.length, strengths, potential };
}

export function fmt(m) {
  return `${m.value.toFixed(m.digits)}${m.unit}`;
}
export function fmtRange(m) {
  return `${m.range[0].toFixed(m.digits)}–${m.range[1].toFixed(m.digits)}${m.unit}`;
}

/** Photo checks from a detection result and the source image. */
export function quality(det, source) {
  const out = [];
  if (!det || !det.faces) return [{ id: 'face', ok: false, label: 'Face found', hint: 'No face detected. Face the camera in even light.' }];
  out.push({ id: 'face', ok: det.faces === 1, label: 'One face in frame', hint: det.faces > 1 ? 'More than one face detected. Crop the photo or retake alone.' : '' });
  const P = det.points;
  const rp = P[IDX.rPupil], lp = P[IDX.lPupil];
  const roll = (Math.atan2(lp[1] - rp[1], lp[0] - rp[0]) * 180) / Math.PI;
  out.push({ id: 'roll', ok: Math.abs(roll) < 6, label: 'Head level', hint: `Head is tilted ${Math.abs(roll).toFixed(0)}°. Level your eyes with the camera.` });
  const zr = P[IDX.rZyg], zl = P[IDX.lZyg], nose = P[IDX.noseTip];
  const yaw = ((nose[0] - zr[0]) / (zl[0] - zr[0]) - 0.5);
  out.push({ id: 'yaw', ok: Math.abs(yaw) < 0.07, label: 'Facing forward', hint: `Turn ${yaw > 0 ? 'slightly to your right' : 'slightly to your left'} so your nose points at the lens.` });
  const faceW = Math.abs(zl[0] - zr[0]) / det.width;
  out.push({ id: 'size', ok: faceW > 0.22 && faceW < 0.85, label: 'Good distance', hint: faceW <= 0.22 ? 'Move closer, or use a tighter crop.' : 'Move back a little so your whole face fits.' });
  const smile = Math.max(det.blend?.mouthSmileLeft || 0, det.blend?.mouthSmileRight || 0);
  const open = det.blend?.jawOpen || 0;
  out.push({ id: 'expr', ok: smile < 0.45 && open < 0.2, label: 'Neutral expression', hint: 'Relax your face with lips gently closed.' });
  const lum = luminance(source);
  if (lum != null) out.push({ id: 'light', ok: lum > 70 && lum < 210, label: 'Even lighting', hint: lum <= 70 ? 'The photo is dark. Face a window or soft light.' : 'The photo is overexposed. Step away from direct light.' });
  return out;
}

function luminance(source) {
  try {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(source, 0, 0, 64, 64);
    const { data } = x.getImageData(16, 8, 32, 48);
    let s = 0;
    for (let i = 0; i < data.length; i += 4) s += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    return s / (data.length / 4);
  } catch { return null; }
}
