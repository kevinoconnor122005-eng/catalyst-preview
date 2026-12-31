/* Catalyst Staffing website preview. Nothing typed here leaves the page. */
(() => {
  document.documentElement.classList.add('js');
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], still = matchMedia('(prefers-reduced-motion: reduce)');

  const top = $('.top'), menu = $('.menu');
  const toggle = (on) => { top.classList.toggle('open', on); menu.setAttribute('aria-expanded', on); };
  menu.addEventListener('click', () => toggle(!top.classList.contains('open')));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && top.classList.contains('open')) { toggle(false); menu.focus(); } });
  $$('nav a', top).forEach((a) => a.addEventListener('click', () => toggle(false)));

  /* The opening: a crowd of people, and the logo's lens finding one at a time. */
  const cv = $('.hero canvas');
  if (cv) {
    const c = cv.getContext('2d'), hero = $('.hero'), ROLES = ['Physical therapist', 'Occupational therapist', 'Speech-language pathologist', 'Physical therapist assistant', 'Occupational therapy assistant'];
    let W, H, R, step, folk = [], at = { x: 0, y: 0 }, to = { x: 0, y: 0 }, raf = 0;
    const person = (x, y, s, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y - s * .62, s * .3, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - s * .5, y + s * .66); c.lineTo(x - s * .5, y + s * .2); c.arc(x, y + s * .2, s * .5, Math.PI, 0); c.lineTo(x + s * .5, y + s * .66); c.closePath(); c.fill(); };
    const near = (x, y) => folk.reduce((b, p) => Math.hypot(p.x - x, p.y - y) < Math.hypot(b.x - x, b.y - y) ? p : b), rest = () => { const p = W > 720 ? near(W * .77, H * .5) : near(W * .5, H - 165); return { x: p.x, y: p.y }; };
    const draw = () => {
      c.clearRect(0, 0, W, H); let one = null, d0 = 1e9;
      for (const p of folk) { const d = Math.hypot(p.x - at.x, p.y - at.y); if (d < d0) { d0 = d; one = p; } if (d > R * .93) person(p.x, p.y, step * .27, `rgba(125,138,200,${p.a})`); }
      const g = c.createLinearGradient(0, at.y - R * .5, 0, at.y + R * .55); g.addColorStop(0, '#99c28c'); g.addColorStop(.5, '#5ca6a1'); g.addColorStop(1, '#388ac5');
      c.save(); c.beginPath(); c.arc(at.x, at.y, R, 0, 7); c.fillStyle = '#1b2357'; c.fill(); c.clip(); const k = 1.9;
      for (const p of folk) { const x = at.x + (p.x - at.x) * k, y = at.y + (p.y - at.y) * k; if (p !== one && Math.hypot(x - at.x, y - at.y) < R * 1.4) person(x, y, step * .5, 'rgba(125,138,200,.5)'); }
      person(at.x + (one.x - at.x) * .35, at.y + (one.y - at.y) * .35, R * .8, '#1b2357'); person(at.x + (one.x - at.x) * .35, at.y + (one.y - at.y) * .35, R * .74, g); c.restore();
      c.strokeStyle = '#fff'; c.lineWidth = R * .15; c.beginPath(); c.arc(at.x, at.y, R, 0, 7); c.stroke(); c.lineCap = 'butt'; c.lineWidth = R * .2; c.beginPath(); c.moveTo(at.x - R * .74, at.y + R * .74); c.lineTo(at.x - R * 1.3, at.y + R * 1.3); c.stroke();
      const t = ROLES[one.r]; c.font = '600 17px Figtree, sans-serif'; const w = c.measureText(t).width + 34, x = Math.min(Math.max(at.x - w / 2, 14), W - w - 14), y = Math.min(at.y + R * 1.22, H - 54); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x, y, w, 40, 20); c.fill(); c.fillStyle = '#1b2357'; c.textBaseline = 'middle'; c.fillText(t, x + 17, y + 21);
    };
    const tick = () => { at.x += (to.x - at.x) * .11; at.y += (to.y - at.y) * .11; draw(); raf = Math.hypot(to.x - at.x, to.y - at.y) > .4 ? requestAnimationFrame(tick) : 0; };
    const go = (x, y) => { to = { x, y }; if (still.matches) { at = { ...to }; draw(); } else if (!raf) raf = requestAnimationFrame(tick); };
    const size = () => {
      const r = hero.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = W * q; cv.height = H * q; c.setTransform(q, 0, 0, q, 0, 0); step = W > 720 ? 62 : 46; R = W > 720 ? Math.min(118, W * .085) : 66; folk = [];
      const text = $('.hero .wrap').getBoundingClientRect(), edge = W > 720 ? W * .53 : 0, topAt = W > 720 ? 112 : H - 300; let n = 0;
      for (let y = topAt + step * .7; y < H + step; y += step * 1.08) for (let x = edge + ((n++ % 2) * step) / 2; x < W + step; x += step) { const fade = W > 720 ? Math.min(1, Math.max(0, (x - edge) / (W * .16))) * Math.min(1, (y - 100) / 130) : 1; folk.push({ x, y, r: Math.floor(Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5)) % 5, a: .5 * fade }); }
      const s = rest(); folk.find((p) => p.x === s.x && p.y === s.y).r = 0; at = { ...s }; to = { ...s }; draw();
    };
    size(); document.fonts?.ready.then(draw); let was = innerWidth; addEventListener('resize', () => { if (innerWidth !== was) { was = innerWidth; size(); } });
    if (!still.matches) { const s = rest(); at = { x: s.x + (W > 720 ? W * .14 : W * .3), y: s.y - 90 }; go(s.x, s.y); }
    hero.addEventListener('pointermove', (e) => { const b = hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (W > 720 ? x > W * .56 : y > H - 290) go(x, Math.min(y, H - R * .9)); });
    hero.addEventListener('pointerleave', () => { const s = rest(); go(s.x, s.y); });
  }

  /* One role at a time. Arrow keys move between roles. */
  const tabs = $$('.tabs button');
  const show = (t, focus) => { tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; }); if (focus) t.focus(); };
  tabs.forEach((t, i) => { t.addEventListener('click', () => show(t)); t.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length], true); } }); });

  /* The sentence on the first page fills in the request form. */
  const sayForm = $('#say');
  if (sayForm) { const link = $('#say-go'), set = () => { link.href = 'employers.html?' + new URLSearchParams(new FormData(sayForm)) + '#request'; }; sayForm.addEventListener('change', set); set(); sayForm.addEventListener('submit', (e) => { e.preventDefault(); location.href = link.href; }); }

  const f = $('form.ask');
  if (f) {
    for (const [k, v] of new URLSearchParams(location.search)) { const el = f.elements[k]; if (el?.tagName === 'SELECT' && [...el.options].some((o) => o.value === v)) el.value = v; }
    const why = (el) => { const v = el.value.trim(); if (el.required && !v) return el.dataset.need; if (v && el.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) return 'Check the email address.'; if (v && el.type === 'tel' && v.replace(/\D/g, '').length < 10) return 'Add the full number with area code.'; if (el.type === 'file' && el.files[0]) { if (!/\.(pdf|docx?)$/i.test(el.files[0].name)) return 'Use a PDF or Word file.'; if (el.files[0].size > 8e6) return 'Use a file under 8 MB.'; } return ''; };
    const mark = (el) => { const t = why(el), id = el.name + '-bad'; let p = document.getElementById(id); if (!t) { p?.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); return true; } if (!p) { p = document.createElement('span'); p.id = id; p.className = 'bad'; el.after(p); } p.textContent = t; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', id); return false; };
    const all = [...f.elements].filter((e) => e.name); all.forEach((el) => el.addEventListener('input', () => { if (el.hasAttribute('aria-invalid')) mark(el); }));   // clears while typing, so the button never moves under the pointer
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const bad = all.filter((el) => !mark(el)); if (bad.length) return bad[0].focus();
      const box = document.createElement('div'); box.className = 'done'; box.tabIndex = -1; const h = document.createElement('h2'), p = document.createElement('p'), dl = document.createElement('dl'), b = document.createElement('button'); h.textContent = f.dataset.done; p.textContent = 'This is a preview, so nothing was sent or saved. On the finished site this goes straight to Catalyst.';
      for (const el of all) { const v = el.type === 'file' ? el.files[0]?.name : el.value.trim(); if (!v) continue; const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = el.closest('label').firstChild.textContent.trim(); dd.textContent = v; dl.append(dt, dd); }
      b.type = 'button'; b.className = 'btn'; b.textContent = 'Change something'; b.addEventListener('click', () => { box.replaceWith(f); all[0].focus(); }); box.append(h, p, dl, b); f.replaceWith(box); box.focus(); box.scrollIntoView({ block: 'center' });
    });
  }
})();
