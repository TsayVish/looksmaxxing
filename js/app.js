// Hash router and app shell.
import * as landing from './views/landing.js';
import * as intake from './views/intake.js';
import * as capture from './views/capture.js';
import * as analyzing from './views/analyzing.js';
import * as report from './views/report.js';
import * as plan from './views/plan.js';
import * as progress from './views/progress.js';

const routes = [
  [/^\/?$/, landing, 'Facet: facial proportion analysis'],
  [/^\/start$/, intake, 'About you · Facet'],
  [/^\/capture$/, capture, 'Your photo · Facet'],
  [/^\/analyzing$/, analyzing, 'Measuring · Facet'],
  [/^\/sample$/, report, 'Sample report · Facet', () => ({ id: 'sample' })],
  [/^\/report\/([\w-]+)$/, report, 'Your report · Facet', (m) => ({ id: m[1] })],
  [/^\/plan\/([\w-]+)$/, plan, 'Your plan · Facet', (m) => ({ id: m[1] })],
  [/^\/progress$/, progress, 'Your scans · Facet'],
];

const app = document.getElementById('app');
let cleanup = null;
let lastPath = null;

function route() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, anchor] = raw.split('::');
  if (path === lastPath && anchor) { document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' }); return; }
  const hit = routes.find(([re]) => re.test(path)) || routes[0];
  const [re, view, title, params] = hit;
  const m = path.match(re);
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  document.title = title;
  app.classList.remove('enter');
  void app.offsetWidth;
  app.classList.add('enter');
  cleanup = view.render(app, params ? params(m) : {});
  if (path !== lastPath) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  lastPath = path;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const on = path.includes(a.dataset.nav);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (anchor) requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView());
}

window.addEventListener('hashchange', route);
window.addEventListener('scroll', () => {
  document.getElementById('top').classList.toggle('scrolled', window.scrollY > 8);
}, { passive: true });
route();
