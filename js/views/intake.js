import { getDraft, setDraft } from '../lib/store.js';
import { GOALS } from '../lib/methods.js';
import { esc } from '../lib/ui.js';

const GOAL_HINTS = {
  skin: 'Texture, tone, breakouts and early ageing', eyes: 'Puffiness, dark circles and brow framing', jaw: 'Definition along the jaw and under the chin',
  hair: 'A cut and style matched to your face shape', lips: 'Lip care, balance and a brighter smile', body: 'Facial definition through body composition',
  posture: 'Head and neck posture that sharpens your profile', style: 'Eyewear, facial hair and everyday grooming',
};

const seg = (name, value, options) => `<div class="seg" role="radiogroup">${options.map(([v, l]) =>
  `<label><input type="radio" name="${name}" value="${v}" ${value === v ? 'checked' : ''} required><span>${l}</span></label>`).join('')}</div>`;

export function render(el) {
  let step = 0;
  const d = getDraft();

  const steps = [
    () => `
      <h1>A little about you</h1>
      <p class="lede">Typical ranges for six measurements differ by sex, and your age shapes which skin steps make sense.</p>
      <div style="height:36px"></div>
      <div class="field">
        <label for="name">First name <span class="muted">(optional)</span></label>
        <div class="hint">Used only to title your report.</div>
        <input class="input" id="name" name="name" autocomplete="given-name" value="${esc(d.name || '')}">
      </div>
      <fieldset class="field"><legend>Sex</legend><div class="hint">Used to choose typical ranges.</div>
        ${seg('sex', d.sex, [['female', 'Female'], ['male', 'Male']])}</fieldset>
      <fieldset class="field"><legend>Age range</legend><div class="hint">Shapes which skin steps are suggested.</div>
        ${seg('age', d.age, [['18-24', '18–24'], ['25-34', '25–34'], ['35-44', '35–44'], ['45-54', '45–54'], ['55+', '55+']])}</fieldset>
      <div class="field">
        <label for="ancestry">Ancestry <span class="muted">(optional)</span></label>
        <div class="hint">Recorded with your report for context. Ranges are not yet adjusted by ancestry.</div>
        <select class="input" id="ancestry" name="ancestry">
          ${['Prefer not to say', 'African', 'East Asian', 'South Asian', 'Southeast Asian', 'European', 'Middle Eastern or North African', 'Hispanic or Latino', 'Indigenous', 'Mixed or other'].map((a) => `<option ${d.ancestry === a ? 'selected' : ''}>${a}</option>`).join('')}
        </select>
      </div>`,
    () => `
      <h1>What would you like to work on?</h1>
      <p class="lede">Choose any that apply. Your plan puts these first, alongside what your measurements suggest.</p>
      <div style="height:36px"></div>
      <fieldset class="field"><legend class="sr">Goals</legend>
        <div class="choices">${GOALS.map((g) => `
          <label class="choice"><input type="checkbox" name="goals" value="${g.id}" ${(d.goals || []).includes(g.id) ? 'checked' : ''}>
            <span class="box"><b>${g.label}</b><small>${GOAL_HINTS[g.id]}</small></span></label>`).join('')}
        </div>
      </fieldset>`,
    () => `
      <h1>How much do you want to take on?</h1>
      <p class="lede">The plan only includes steps that fit. You can always come back and change this.</p>
      <div style="height:36px"></div>
      <fieldset class="field"><legend>Time and effort</legend><div class="hint">How much routine are you comfortable adding?</div>
        ${seg('effort', d.effort, [['low', 'A few minutes a day'], ['medium', 'Some regular habits'], ['high', 'I’m ready to commit']])}</fieldset>
      <fieldset class="field"><legend>Budget</legend><div class="hint">For products, appointments and the occasional purchase.</div>
        ${seg('budget', d.budget, [['minimal', 'As little as possible'], ['moderate', 'A moderate amount'], ['flexible', 'Flexible']])}</fieldset>`,
  ];

  function draw() {
    el.innerHTML = `
      <div class="wrap page">
        <div class="progress-rail" aria-label="Step ${step + 1} of 4">${[0, 1, 2, 3].map((i) => `<span class="${i <= step ? 'on' : ''}"></span>`).join('')}</div>
        <form class="form" novalidate>
          ${steps[step]()}
          <p class="notice" hidden></p>
          <div class="form-actions">
            ${step > 0 ? '<button type="button" class="btn ghost" data-back>Back</button>' : '<a class="btn ghost" href="#/">Cancel</a>'}
            <span class="spacer"></span>
            <span class="muted small">Step ${step + 1} of 4</span>
            <button class="btn" type="submit">${step === 2 ? 'Continue to photo' : 'Continue'}</button>
          </div>
        </form>
      </div>`;
    const form = el.querySelector('form');
    form.querySelector('[data-back]')?.addEventListener('click', () => { collect(form); step--; draw(); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      collect(form);
      const err = validate();
      if (err) { const n = form.querySelector('.notice'); n.textContent = err; n.hidden = false; return; }
      if (step < 2) { step++; draw(); el.querySelector('h1')?.focus?.(); window.scrollTo(0, 0); } else location.hash = '#/capture';
    });
  }

  function collect(form) {
    const fd = new FormData(form);
    if (step === 0) { d.name = (fd.get('name') || '').trim().slice(0, 40); d.sex = fd.get('sex') || d.sex; d.age = fd.get('age') || d.age; d.ancestry = fd.get('ancestry'); }
    if (step === 1) d.goals = fd.getAll('goals');
    if (step === 2) { d.effort = fd.get('effort') || d.effort; d.budget = fd.get('budget') || d.budget; }
    setDraft(d);
  }

  function validate() {
    if (step === 0 && !d.sex) return 'Choose a sex so Facet can use the right typical ranges.';
    if (step === 0 && !d.age) return 'Choose an age range.';
    if (step === 1 && !(d.goals || []).length) return 'Choose at least one thing to work on.';
    if (step === 2 && (!d.effort || !d.budget)) return 'Choose both an effort level and a budget.';
    return '';
  }

  draw();
}
