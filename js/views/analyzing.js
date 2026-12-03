import { session } from '../lib/session.js';
import { figure } from '../lib/draw.js';
import { getTessellation } from '../lib/landmarks.js';
import { analyze } from '../lib/metrics.js';
import { saveAnalysis, getDraft, newId, compactPoints } from '../lib/store.js';
import { wait, toast } from '../lib/ui.js';

const TASKS = ['Mapping 478 landmarks', 'Levelling to the pupil line', 'Measuring proportions', 'Comparing with typical ranges', 'Building your plan'];

export function render(el) {
  const photo = session.photo;
  if (!photo) { location.replace('#/capture'); return; }
  let alive = true;
  const size = { width: photo.width, height: photo.height };

  el.innerHTML = `
    <div class="wrap page">
      <div class="analyse">
        <div class="stage" id="stage" style="aspect-ratio:${size.width} / ${size.height}">
          ${figure({ points: photo.det.points, size, image: photo.dataURL, mesh: true, tess: getTessellation(), tracing: true, className: 'on-photo', label: 'Your photo being measured' })}
          <div class="scanline"></div>
        </div>
        <div>
          <h1 style="font-size:var(--step-4)">Measuring your face</h1>
          <p class="lede" style="margin-top:16px">This happens on your device and takes a few seconds.</p>
          <ul class="tasks">${TASKS.map((t) => `<li><i></i>${t}</li>`).join('')}</ul>
        </div>
      </div>
    </div>`;

  requestAnimationFrame(() => el.querySelector('#stage').classList.add('go'));
  const items = [...el.querySelectorAll('.tasks li')];

  (async () => {
    const intake = getDraft();
    let result;
    for (let i = 0; i < items.length; i++) {
      items[i].classList.add('doing');
      await wait(i === 0 ? 900 : 520);
      if (!alive) return;
      if (i === 2) result = analyze(photo.det.points, intake.sex);
      items[i].classList.remove('doing');
      items[i].classList.add('done');
    }
    const id = newId();
    const rec = {
      id, createdAt: Date.now(), intake: { ...intake }, size, image: photo.dataURL,
      points: compactPoints(photo.det.points), within: result.summary.within,
    };
    if (!saveAnalysis(rec)) toast('Browser storage is full, so this report won’t be saved after you leave.');
    session.lastRecord = rec;
    session.photo = null;
    await wait(250);
    if (alive) location.replace(`#/report/${id}`);
  })();

  return () => { alive = false; };
}
