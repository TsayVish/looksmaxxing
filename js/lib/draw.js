// SVG rendering of tracings and measurement marks over a photo or the sample face.
import { CONTOURS } from './landmarks.js';

const f = (n) => Math.round(n * 10) / 10;

/** Smooth path through points (Catmull-Rom converted to cubic Bézier). */
export function smooth(pts, closed = false) {
  if (pts.length < 2) return '';
  const P = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let dStr = `M${f(P[1][0])},${f(P[1][1])}`;
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    dStr += `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return closed ? dStr + 'Z' : dStr;
}

export function facePaths(points) {
  const c = (key) => CONTOURS[key].map((i) => points[i]).filter(Boolean);
  const eye = (u, l) => smooth([...c(u), ...c(l).slice(1, -1)], true);
  const out = [
    { d: smooth(c('oval'), true), cls: 'oval' },
    { d: eye('rEyeUpper', 'rEyeLower'), cls: 'eye' },
    { d: eye('lEyeUpper', 'lEyeLower'), cls: 'eye' },
    { d: smooth(c('rBrow')), cls: 'brow' },
    { d: smooth(c('lBrow')), cls: 'brow' },
    { d: smooth(c('noseBridge').slice(2)), cls: 'nose' },
    { d: smooth(c('noseBase')), cls: 'nose' },
    { d: smooth([...c('lipsUpperOuter'), ...c('lipsLowerOuter').slice(1, -1)], true), cls: 'lips' },
    { d: smooth(c('lipsUpperInner')), cls: 'lips-inner' },
  ];
  return out;
}

let clipSeq = 0;
function iris(points, idx, r, eyePath) {
  const p = points[idx];
  if (!p) return '';
  const id = `eyeclip${++clipSeq}`;
  return `<clipPath id="${id}"><path d="${eyePath}"/></clipPath><circle class="iris" clip-path="url(#${id})" cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r)}" vector-effect="non-scaling-stroke"/>`;
}

function markSVG(marks, scale, cls = '') {
  return marks.map((mk) => {
    const [a, b] = [mk.a, mk.b];
    if (mk.kind === 'guide') {
      return `<line class="mk-guide ${cls}" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" vector-effect="non-scaling-stroke"/>`;
    }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / L * scale, ny = (b[0] - a[0]) / L * scale;
    const tick = (p) => `<line class="mk-tick ${cls}" x1="${f(p[0] - nx)}" y1="${f(p[1] - ny)}" x2="${f(p[0] + nx)}" y2="${f(p[1] + ny)}" vector-effect="non-scaling-stroke"/>`;
    return `<line class="mk ${cls}" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" vector-effect="non-scaling-stroke"/>${tick(a)}${tick(b)}`;
  }).join('');
}

/** Bounding box for a set of landmark indices, padded and clamped to the image. */
export function focusBox(points, idxs, size, pad = 0.18, aspect = 1) {
  const pts = idxs.map((i) => points[i]).filter(Boolean);
  let x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
  let y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let W = w * (1 + pad * 2), H = h * (1 + pad * 2);
  if (W / H > aspect) H = W / aspect; else W = H * aspect;
  W = Math.min(W, size.width); H = Math.min(H, size.height);
  return [clampN(cx - W / 2, 0, size.width - W), clampN(cy - H / 2, 0, size.height - H), W, H];
}
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Renders a figure. opts: { points, size, image, viewBox, tracing, mesh, marks, symmetry, className }
 */
export function figure(o) {
  const { points, size } = o;
  const vb = o.viewBox || [0, 0, size.width, size.height];
  const scale = vb[2] / 90;
  const parts = [];
  if (o.image) parts.push(`<image href="${o.image}" x="0" y="0" width="${size.width}" height="${size.height}" preserveAspectRatio="none"/>`);
  if (o.image && o.veil) parts.push(`<rect class="veil" x="0" y="0" width="${size.width}" height="${size.height}"/>`);
  if (o.mesh && o.tess) {
    const segs = o.tess.map(({ start, end }) => {
      const a = points[start], b = points[end];
      return a && b ? `M${f(a[0])},${f(a[1])}L${f(b[0])},${f(b[1])}` : '';
    }).join('');
    parts.push(`<path pathLength="1" class="mesh" d="${segs}" vector-effect="non-scaling-stroke"/>`);
  }
  if (o.tracing) {
    const eyeR = Math.hypot(points[133][0] - points[33][0], points[133][1] - points[33][1]) * 0.19;
    const fp = facePaths(points);
    parts.push(`<g class="tracing">${fp.map((p) => `<path pathLength="1" class="${p.cls}" d="${p.d}" vector-effect="non-scaling-stroke"/>`).join('')}${iris(points, 468, eyeR, fp[1].d)}${iris(points, 473, eyeR, fp[2].d)}</g>`);
  }
  if (o.symmetry) {
    const maxDev = Math.max(...o.symmetry.map((s) => s.dev), 0.02);
    parts.push(`<g class="sym">${o.symmetry.map((s) => {
      const t = Math.min(1, s.dev / maxDev);
      const r = scale * (0.6 + t * 1.6);
      return [s.pa, s.pb].map((p) => `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r)}" style="--t:${t.toFixed(2)}"/>`).join('');
    }).join('')}</g>`);
  }
  if (o.marks) parts.push(`<g class="marks">${markSVG(o.marks, scale * 0.9)}</g>`);
  return `<svg class="fig ${o.className || ''}" viewBox="${vb.map(f).join(' ')}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${o.label || 'Face tracing'}">${parts.join('')}</svg>`;
}
