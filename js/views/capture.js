import { loadModel, detect } from '../lib/landmarks.js';
import { quality } from '../lib/metrics.js';
import { session } from '../lib/session.js';
import { getDraft } from '../lib/store.js';
import { icons, esc } from '../lib/ui.js';

const MAX = 1100;

export function render(el) {
  const draft = getDraft();
  let stream = null, loop = null, alive = true, current = null;

  el.innerHTML = `
    <div class="wrap page">
      <div class="progress-rail" aria-label="Step 4 of 4">${'<span class="on"></span>'.repeat(4)}</div>
      <div class="page-head">
        <div>
          <h1>Take a front photo</h1>
          <p class="lede">One clear, front-facing photo is all Facet needs. It is measured here in your browser and never uploaded.</p>
        </div>
      </div>
      ${!draft.sex ? '<p class="notice info">You haven’t answered the intake questions yet, so Facet will use general ranges. <a class="link" href="#/start">Answer them first</a></p>' : ''}
      <div class="capture">
        <div>
          <div class="stage plate" id="stage">
            <div class="dropzone" id="drop">
              <div class="icon">${icons.face}</div>
              <div><h3>Add your photo</h3><p class="muted small" style="margin-top:6px">Drop an image here, choose a file, or use your camera.</p></div>
              <div class="row">
                <label class="btn">${icons.upload}<span>Choose a photo</span><input type="file" accept="image/*" id="file" class="sr"></label>
                <button class="btn ghost" id="cam">${icons.camera}<span>Use camera</span></button>
              </div>
            </div>
          </div>
        </div>
        <aside class="side" id="side">
          <h3>For an accurate measurement</h3>
          <ul class="tips">
            <li>${icons.sun}<span>Face a window or soft light so both sides are evenly lit.</span></li>
            <li>${icons.level}<span>Hold the camera at eye level, about an arm’s length away. Close-up selfies distort proportions.</span></li>
            <li>${icons.face}<span>Relax your face with lips gently closed. Pull hair away from your forehead and jaw.</span></li>
            <li>${icons.glasses}<span>Remove glasses and anything covering your face.</span></li>
          </ul>
          <div id="status"></div>
        </aside>
      </div>
    </div>`;

  const stage = el.querySelector('#stage');
  const status = el.querySelector('#status');
  const drop = el.querySelector('#drop');

  // Start loading the model straight away so it is ready by the time a photo arrives.
  loadModel().catch(() => {});

  el.querySelector('#file').addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) fromFile(f); });
  el.querySelector('#cam').addEventListener('click', startCamera);
  ['dragenter', 'dragover'].forEach((t) => stage.addEventListener(t, (e) => { e.preventDefault(); stage.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((t) => stage.addEventListener(t, (e) => { e.preventDefault(); stage.classList.remove('drag'); }));
  stage.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f && f.type.startsWith('image/')) fromFile(f); });

  function setStatus(html) { status.innerHTML = html; }

  function fromFile(file) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); useSource(img, img.naturalWidth, img.naturalHeight, false); };
    img.onerror = () => setStatus('<p class="notice">That file couldn’t be opened as an image. Try a JPEG or PNG.</p>');
    img.src = url;
  }

  async function useSource(src, w, h, mirrored) {
    stopCamera();
    const k = Math.min(1, MAX / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    const x = c.getContext('2d');
    if (mirrored) { x.translate(c.width, 0); x.scale(-1, 1); }
    x.drawImage(src, 0, 0, c.width, c.height);
    const dataURL = c.toDataURL('image/jpeg', 0.88);
    stage.classList.remove('plate');
    stage.innerHTML = `<img src="${dataURL}" alt="Your photo">`;
    stage.style.aspectRatio = `${c.width} / ${c.height}`;
    setStatus('<p class="notice info">Checking your photo. The first time, the face model takes a few seconds to download.</p>');
    let det;
    try {
      det = await detect(c);
    } catch (err) {
      console.error(err);
      setStatus(`<p class="notice">The face model couldn’t load. Check your internet connection, then try again. The model is downloaded once; your photo is never sent.</p>
        <div class="row" style="display:flex;gap:10px"><button class="btn" id="retry">Try again</button><button class="btn ghost" id="again">Choose another photo</button></div>`);
      status.querySelector('#retry').onclick = () => useSource(c, c.width, c.height, false);
      status.querySelector('#again').onclick = reset;
      return;
    }
    if (!alive) return;
    const checks = quality(det, c);
    current = { dataURL, width: c.width, height: c.height, det };
    const blocking = !det.faces;
    const bad = checks.filter((q) => !q.ok);
    setStatus(`
      <h3>Photo check</h3>
      <ul class="checks">${checks.map((q) => `<li class="${q.ok ? '' : 'bad'}"><span class="dot"></span><span>${esc(q.label)}${q.ok ? '' : `<span class="h">${esc(q.hint)}</span>`}</span></li>`).join('')}</ul>
      ${!blocking && bad.length ? '<p class="notice">You can continue, but the flagged items will make some measurements less reliable.</p>' : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${blocking ? '' : `<button class="btn" id="go">${bad.length ? 'Measure anyway' : 'Measure this photo'}</button>`}
        <button class="btn ghost" id="again">${blocking ? 'Try another photo' : 'Retake'}</button>
      </div>`);
    status.querySelector('#again').onclick = reset;
    status.querySelector('#go')?.addEventListener('click', () => { session.photo = current; location.hash = '#/analyzing'; });
  }

  function reset() {
    stopCamera();
    current = null;
    stage.classList.add('plate');
    stage.style.aspectRatio = '';
    stage.innerHTML = '';
    stage.appendChild(drop);
    setStatus('');
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) { setStatus('<p class="notice">This browser can’t open the camera. Choose a photo instead.</p>'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1600 } }, audio: false });
    } catch {
      setStatus('<p class="notice">Camera access was blocked. Allow it in your browser’s site settings, or choose a photo instead.</p>');
      return;
    }
    if (!alive) { stopCamera(); return; }
    stage.classList.remove('plate');
    stage.innerHTML = `
      <video class="mirror" autoplay playsinline muted></video>
      <svg class="guide" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><mask id="hole"><rect width="400" height="500" fill="#fff"/><ellipse cx="200" cy="235" rx="118" ry="160" fill="#000"/></mask></defs>
        <rect class="shade" width="400" height="500" mask="url(#hole)"/><ellipse cx="200" cy="235" rx="118" ry="160"/>
      </svg>
      <div class="live" id="live"><span class="pill">Starting camera</span></div>`;
    const video = stage.querySelector('video');
    video.srcObject = stream;
    await video.play().catch(() => {});
    setStatus(`<p class="muted small" style="margin-bottom:16px" id="camhint">Waiting for the camera picture…</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="snap" disabled>${icons.camera}<span>Take photo</span></button><button class="btn ghost" id="cancel">Cancel</button></div>`);
    const snap = status.querySelector('#snap');
    const hint = status.querySelector('#camhint');
    const live = stage.querySelector('#live');
    status.querySelector('#cancel').onclick = reset;

    // Webcams often send black frames while warming up, so only allow a
    // capture once a real picture is coming through.
    let ready = false, busy = false, darkSince = performance.now();
    snap.onclick = () => {
      const f = grab(video);
      if (!f || f.lum < 8) { hint.textContent = 'The camera picture is still black. Give it a moment, then try again.'; return; }
      useSource(f.canvas, f.canvas.width, f.canvas.height, false);
    };
    const tick = async () => {
      if (!stream || !alive || busy) return;
      const f = grab(video);
      if (!f || f.lum < 8) {
        ready = false; snap.disabled = true;
        const waited = performance.now() - darkSince;
        live.innerHTML = '<span class="pill">Waiting for camera</span>';
        hint.textContent = waited > 5000
          ? 'The camera is only sending a black picture. Close other apps that use the camera, check that your browser is allowed in System Settings › Privacy & Security › Camera, then press Cancel and try again. Or choose a photo instead.'
          : 'Waiting for the camera picture…';
        return;
      }
      if (!ready) { ready = true; snap.disabled = false; hint.textContent = 'Line your face up with the oval. The checks update live.'; }
      busy = true;
      try {
        const det = await detect(f.canvas);
        const q = quality(det, f.canvas);
        live.innerHTML = q.map((c) => `<span class="pill ${c.ok ? 'ok' : ''}">${esc(c.label)}</span>`).join('');
      } catch (err) {
        console.error(err);
        live.innerHTML = '<span class="pill">Loading face model</span>';
      } finally { busy = false; }
    };
    loop = setInterval(tick, 400);
  }

  // Copies the current video frame (unmirrored) to a canvas and measures its brightness.
  function grab(video) {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return null;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(video, 0, 0, w, h);
    const s = document.createElement('canvas'); s.width = 32; s.height = 32;
    const sx = s.getContext('2d', { willReadFrequently: true });
    sx.drawImage(c, 0, 0, 32, 32);
    const { data } = sx.getImageData(0, 0, 32, 32);
    let lum = 0;
    for (let i = 0; i < data.length; i += 4) lum += (data[i] + data[i + 1] + data[i + 2]) / 3;
    return { canvas: c, lum: lum / (data.length / 4) };
  }

  function stopCamera() {
    clearInterval(loop); loop = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  return () => { alive = false; stopCamera(); };
}
