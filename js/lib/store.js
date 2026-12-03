// Local persistence. Everything stays in this browser.
import { demoPoints, DEMO_SIZE, DEMO_INTAKE } from './demo.js';

const KEY = 'facet.v1.analyses';
const DRAFT = 'facet.v1.draft';

function read(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function listAnalyses() {
  return read(KEY, []).sort((a, b) => b.createdAt - a.createdAt);
}

export function getAnalysis(id) {
  if (id === 'sample') return sample();
  return read(KEY, []).find((a) => a.id === id) || null;
}

export function saveAnalysis(rec) {
  const all = read(KEY, []);
  all.push(rec);
  if (!write(KEY, all)) {
    // Storage full: drop the oldest photos but keep their measurements.
    for (const a of all) { if (a.id !== rec.id && a.image) { a.image = null; if (write(KEY, all)) return true; } }
    return false;
  }
  return true;
}

export function deleteAnalysis(id) {
  write(KEY, read(KEY, []).filter((a) => a.id !== id));
}

export function compactPoints(points) {
  const out = [];
  const n = Math.max(...Object.keys(points).map(Number)) + 1;
  for (let i = 0; i < n; i++) { const p = points[i]; out.push(p ? [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] : null); }
  return out;
}
export function expandPoints(arr) {
  if (!Array.isArray(arr)) return arr;
  const out = {};
  arr.forEach((p, i) => { if (p) out[i] = [p[0], p[1], 0]; });
  return out;
}

export function getDraft() { return read(DRAFT, { goals: [] }); }
export function setDraft(d) { write(DRAFT, d); }

function sample() {
  return {
    id: 'sample', demo: true, createdAt: Date.UTC(2026, 10, 18, 15, 0), intake: DEMO_INTAKE,
    size: DEMO_SIZE, image: null, points: demoPoints(),
  };
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
