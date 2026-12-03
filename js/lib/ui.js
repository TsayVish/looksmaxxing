// Small shared UI helpers and icons.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ic = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const icons = {
  lock: ic('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
  device: ic('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  erase: ic('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  upload: ic('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  camera: ic('<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  check: ic('<path d="M5 12.5 10 17l9-10"/>'),
  sun: ic('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  level: ic('<path d="M3 12h18"/><circle cx="12" cy="12" r="3"/>'),
  face: ic('<path d="M12 3c4 0 6.5 3 6.5 7.5 0 5-3 10.5-6.5 10.5S5.5 15.5 5.5 10.5C5.5 6 8 3 12 3Z"/><path d="M9.5 15.5c1.5.8 3.5.8 5 0"/>'),
  ruler: ic('<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>'),
  glasses: ic('<circle cx="7" cy="14" r="3.5"/><circle cx="17" cy="14" r="3.5"/><path d="M10.5 14h3M3.5 14 2 9M20.5 14 22 9"/>'),
  print: ic('<path d="M7 9V3h10v6M7 17H4v-8h16v8h-3"/><rect x="7" y="14" width="10" height="7"/>'),
};

export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('on'), 2600);
}

export function fmtDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

export function dots(n, max = 3) {
  return `<span class="dots" aria-label="${n} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
}

export const COST = ['Free', 'Low', 'Medium', 'Higher'];
export const EFFORT = ['', 'Easy', 'Moderate', 'Demanding'];
export const EVIDENCE = { strong: 'Strong evidence', moderate: 'Some evidence', limited: 'Limited evidence' };

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Face-shape label from proportions. */
export function faceShape(metrics) {
  const g = Object.fromEntries(metrics.map((m) => [m.id, m.value]));
  const r = g.faceRatio, jaw = g.jaw;
  if (r >= 1.46) return { name: 'Oblong', text: 'Longer than it is wide, with fairly straight sides. Width at the sides of the hair balances length.' };
  if (r < 1.27 && jaw >= 0.8) return { name: 'Square', text: 'Similar width and length with a strong jaw. Soft texture and some height suit it.' };
  if (r < 1.27) return { name: 'Round', text: 'Similar width and length with soft angles. Height on top and angular frames add structure.' };
  if (jaw < 0.74) return { name: 'Heart', text: 'Widest at the cheekbones, tapering to a narrower chin. Volume around the jaw line balances it.' };
  if (jaw >= 0.84) return { name: 'Rectangular', text: 'Longer, with a jaw nearly as wide as the cheekbones. Side volume and soft fringes suit it.' };
  return { name: 'Oval', text: 'Slightly longer than wide with a gentle taper to the chin. Suits most hairstyles and frames.' };
}

export function shapeIcon(name) {
  const paths = {
    Oval: 'M22 4c10 0 16 9 16 22S31 50 22 50 6 39 6 26 12 4 22 4Z',
    Oblong: 'M22 3c9 0 14 6 14 14v18c0 9-6 16-14 16S8 44 8 35V17C8 9 13 3 22 3Z',
    Round: 'M22 6c10 0 17 8 17 20s-7 22-17 22S5 38 5 26 12 6 22 6Z',
    Square: 'M8 10c0-4 3-6 7-6h14c4 0 7 2 7 6v26c0 8-6 13-14 13S8 44 8 36Z',
    Heart: 'M22 4c11 0 17 7 17 15 0 12-9 31-17 31S5 31 5 19C5 11 11 4 22 4Z',
    Rectangular: 'M9 8c0-3 3-5 6-5h14c3 0 6 2 6 5v32c0 6-6 11-13 11S9 46 9 40Z',
  };
  return `<svg viewBox="0 0 44 54" aria-hidden="true"><path d="${paths[name] || paths.Oval}" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 20h32M22 2v50" stroke="currentColor" stroke-width=".8" stroke-dasharray="2 2" opacity=".6"/></svg>`;
}
