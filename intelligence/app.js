/* The staffing prototype's screens. Records come from data.js, points from score.js. What the user saves stays in this browser. */
(() => {
  const D = window.CATALYST, S = window.Score, KEY = 'catalyst.v1', $ = (id) => document.getElementById(id);
  const store = Object.assign({ saved: {}, added: [] }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { say('This browser would not save that. Export a file instead.'); } };
  let R; const rerun = () => { R = S.run(D, store.added.map((p) => ({ ...p }))); }; rerun();
  const DAY = new Date(`${D.day}T12:00`), date = (s) => new Date(`${s}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const STAGES = ['To contact', 'Contacted', 'In conversation', 'Placed', 'Not a fit'];

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className = v; else el.setAttribute(k, v === true ? '' : v); }
    el.append(...kids.flat(3).filter((k) => k !== null && k !== undefined && k !== false && k !== '')); return el;
  }
  function g(tag, props, ...kids) { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props || {})) el.setAttribute(k, v); el.append(...kids.flat(2)); return el; }
  const out = (href, label) => /^https:\/\//.test(href || '') ? h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, label) : null;
  const say = (t) => { $('notice').textContent = t; $('notice').hidden = !t; };
  const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
  const fill = (n, max, full) => { const b = h('b'); b.style.width = `${n / max * 100}%`; b.style.setProperty('--full', full); return h('i', { 'aria-hidden': 'true' }, b); };
  const score = (n) => h('div', { class: 'score' }, h('span', { 'aria-label': `${n} points out of 100` }, String(n)), fill(n, 100, '46px'));
  const AVAIL = { open: 'Says they are open to work', ending: 'Contract is ending', unknown: 'Not known if available' };
  const BASIS = { verified: 'Verified', inferred: 'Our estimate', unknown: 'Not available', added: 'Added by you' };
  const QUAL = { license: 'a license', certificate: 'a certificate', degree: 'a degree', diploma: 'a high school diploma', cdl: 'a commercial driving license' };
  const list = (a) => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0] || '';
  const asks = (e) => e.quals?.length ? list(e.quals.map((q) => QUAL[q.k])) : '';
  const exper = (e) => e.years === null || e.years === undefined ? '' : e.years === 0 ? 'none needed, or training given' : `${plural(e.years, 'year')} or more`;
  const reachBy = (e) => list([e.contact?.phone && 'phone', e.contact?.email && 'email'].filter(Boolean));
  const away = (x) => x.miles === null ? 'distance not known' : `${x.miles} miles away`;

  function saveButton(id, name) {
    const b = h('button', { type: 'button', class: 'save' }), draw = () => { const on = !!store.saved[id]; b.setAttribute('aria-pressed', on); b.textContent = on ? 'Saved' : 'Save'; b.setAttribute('aria-label', `${on ? 'Remove' : 'Save'} ${name}`); };
    b.addEventListener('click', () => { if (store.saved[id]) { if (store.saved[id].note) store.saved[id].dropped = true; delete store.saved[id]; } else store.saved[id] = { stage: STAGES[0], note: '', on: D.day }; keep(); draw(); nav(); if (route().view === 'saved' && !$('profile').open) render(); });
    draw(); return b;
  }

  const best = (r) => r.rate.factors.flatMap((f) => f.reasons.filter((x) => x.points > 0).map((x) => ({ ...x, key: f.key })));
  const topWhy = (e) => { const x = best(e).filter((r) => ['urgency', 'value'].includes(r.key)).sort((a, b) => b.points - a.points).slice(0, 2).map((r) => r.text); return x.join(' ') || 'The job is advertised. Nothing else stands out yet.'; };
  function jobRow(e, back = 'employers') {
    return h('li', { class: 'row' }, score(e.rate.score), h('div', {},
      h('h3', {}, h('a', { href: `#/${back}/${e.id}` }, e.employer)),
      h('p', { class: 'meta' }, [e.title, e.town, away(e), e.pay].filter(Boolean).join(', ')),
      h('p', { class: 'why' }, topWhy(e)), h('p', { class: 'meta' }, `Asks for: ${asks(e) || 'not stated'}. Experience: ${exper(e) || 'not stated'}. Contact: ${reachBy(e) || 'none published'}.`), h('p', { class: 'do' }, e.next)), saveButton(e.id, e.employer));
  }
  function personRow(p, back = 'professionals') {
    const u = p.rate.factors[0].reasons.find((r) => r.points > 0);
    return h('li', { class: 'row' }, score(p.rate.score), h('div', {},
      h('h3', {}, h('a', { href: `#/${back}/${p.id}` }, p.name)),
      h('p', { class: 'meta' }, [S.ROLES[p.role], p.specialty, p.town, away(p)].filter(Boolean).join(', ')),
      h('p', { class: 'why' }, u ? u.text : 'No sign yet that they want to move.', ' ', p.rate.factors[1].reasons[1].text), h('p', { class: 'meta' }, AVAIL[p.availability], p.license ? '. License number on record' : '. No license number on record', p.phone ? '. Workplace phone on record.' : '. No phone on record.')), saveButton(p.id, p.name));
  }

  /* ---------- Filters, shared by the lists ---------- */
  const START = { q: '', role: '', reach: '75', contact: '', special: '', ind: '', area: '', qual: '', exp: '', signal: '', min: '0', sort: 'score' };
  const F = { employers: { ...START }, professionals: { ...START, reach: '60' }, matches: { ...START } };
  const REACH = [['15', 'Within 15 miles'], ['30', 'Within 30 miles'], ['60', 'Within 60 miles'], ['75', 'Within 75 miles'], ['9999', 'Any distance']];
  const areas = Object.keys(D.supply), AREA = [['', 'All areas'], ...areas.map((x) => [x, x])];
  const fresh = (e) => e.postings.some((o) => o.firstSeen > D.began && Date.parse(D.at) - Date.parse(o.firstSeen) < 1728e5);
  const SIGNALS = [['', 'Any sign'], ['fresh', 'New in the last two days'], ['temporary', 'Temporary cover'], ['overdue', 'Past its start date'], ['asap', 'Needed right away'], ['repeat', 'Posted more than once'], ['multi', 'Several openings'], ['bonus', 'Pays extra to hire'], ['newgrad', 'Welcomes new graduates'], ['agency', 'Pays agencies already'], ['opening', 'New clinic']];
  const PSIGN = [['', 'Anyone'], ['open', 'Said they are available'], ['30', 'Registered in the last 30 days'], ['90', 'Registered in the last 90 days'], ['noplace', 'No workplace on record']];
  const FIELDS = [...new Set(D.professions.map((p) => p.field))], mins = [['0', 'Any score'], ['40', '40 or more'], ['50', '50 or more'], ['60', '60 or more'], ['70', '70 or more']];
  /* Professions, grouped by field. Only the ones this list really holds, each with its count. */
  const roles = (count) => [['', 'All professions'], ...FIELDS.map((fd) => { const ps = D.professions.filter((p) => p.field === fd && count(p.id)); return ps.length ? { group: fd, items: [...(ps.length > 1 ? [[`f:${fd}`, `All: ${fd.toLowerCase()}`]] : []), ...ps.map((p) => [p.id, `${p.plural} (${count(p.id)})`])] } : null; }).filter(Boolean)];
  const isRole = (r, want) => !want || (want.startsWith('f:') ? S.FIELD[r] === want.slice(2) : r === want);
  const tally = (l) => Object.entries(l.reduce((o, x) => { o[x] = (o[x] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v, n]) => [v, `${v} (${n})`]);
  const HEALTH = ['Outpatient', 'Hospital', 'Home care'];
  const within = (x, f) => f.reach === '9999' || (x.miles !== null && x.miles <= +f.reach);
  const words = (q, ...t) => { const s = t.join(' ').toLowerCase(); return q.toLowerCase().split(/\s+/).every((w) => s.includes(w)); };
  const order = (list, sort) => sort === 'near' ? [...list].sort((a, b) => (a.miles ?? 9999) - (b.miles ?? 9999)) : sort === 'new' ? [...list].sort((a, b) => (b.posted || b.registered || '').localeCompare(a.posted || a.registered || '')) : sort === 'name' ? [...list].sort((a, b) => (a.employer || a.name).localeCompare(b.employer || b.name)) : list;
  const canReach = (c, f) => ({ '': true, any: c.phone || c.email || c.link, phone: c.phone, email: c.email, link: c.link, none: !c.phone && !c.email && !c.link })[f.contact];
  const jobs = (f) => order(R.openings.filter((e) => within(e, f) && S.rolesOf(e).some((r) => isRole(r, f.role)) && (!f.ind || (f.ind === 'health' ? HEALTH.includes(e.setting) : e.setting === f.ind)) && (!f.area || e.area === f.area) && (!f.special || (e.specialties || []).includes(f.special))
    && canReach(e.contact || {}, f) && (!f.qual || (f.qual === 'none' ? !e.quals?.length : e.quals?.some((q) => q.k === f.qual))) && (!f.exp || (f.exp === 'none' ? !exper(e) : exper(e) && (f.exp === '0' ? e.years === 0 : e.years >= +f.exp)))
    && e.rate.score >= +f.min && (!f.signal || (f.signal === 'fresh' ? fresh(e) : f.signal === 'repeat' ? e.postings.length > 1 : S.has(e, f.signal))) && words(f.q, e.employer, e.title, e.town, e.zip, e.group || '', e.setting, (e.specialties || []).join(' '), S.rolesOf(e).map((r) => S.ROLES[r]).join(' '))), f.sort);
  const age = (p) => p.registered ? S.days(p.registered, D.day) : null;
  const folk = (f) => order(R.people.filter((p) => { const n = age(p); return within(p, f) && isRole(p.role, f.role) && (!f.area || p.area === f.area) && (!f.special || p.specialty === f.special) && canReach(p, f)
    && ({ '': true, license: p.license, credential: p.credential, none: !p.license && !p.credential })[f.qual] && (!f.exp || (f.exp === 'none' ? n === null : n !== null && ({ new: n <= 180, 1: n > 365 && n < 1826, 5: n >= 1826 && n < 3652, 10: n >= 3652 })[f.exp]))
    && p.rate.score >= +f.min && ({ '': true, open: p.availability !== 'unknown', 30: n !== null && n <= 30, 90: n !== null && n <= 90, noplace: p.workplace === 'none' })[f.signal] && words(f.q, p.name, p.town, p.zip, p.specialty || '', p.credential || '', S.ROLES[p.role]); }), f.sort);

  const option = (o) => o.group ? h('optgroup', { label: o.group }, o.items.map(option)) : h('option', { value: o[0] }, o[1]);
  /* Four everyday filters stay in view. The rest open on request. */
  function filters(view, fields, draw) {
    const f = F[view], again = [], sum = h('summary', {}), extra = fields.slice(3), told = () => { const n = extra.filter(([k]) => f[k] !== START[k]).length; sum.textContent = n ? `More filters (${n} in use)` : 'More filters'; };
    const pick = ([key, label, opts]) => {
      const s = h('select', { 'data-f': key, onchange: (ev) => { f[key] = ev.target.value; again.forEach((x) => x()); told(); draw(); } }), fill = () => { const l = typeof opts === 'function' ? opts(f) : opts; s.replaceChildren(...l.map(option)); s.value = f[key]; if (s.selectedIndex < 0) { f[key] = ''; s.value = ''; } };
      fill(); if (typeof opts === 'function') again.push(fill); return h('label', {}, label, s);
    };
    const q = h('input', { type: 'search', placeholder: 'Name, town or ZIP', oninput: (ev) => { f.q = ev.target.value.trim(); draw(); } }); q.value = f.q;
    const box = h('div', { class: 'filters', role: 'search' }, h('label', {}, 'Search', q), fields.slice(0, 3).map(pick), h('details', { open: extra.some(([k]) => f[k] !== START[k]) }, sum, h('div', { class: 'extra' }, extra.map(pick)))); told(); return box;
  }
  /* A filter must not quietly drop records whose source says nothing. Count them and offer them. */
  const silent = (f, get, redo) => ['contact', 'qual', 'exp'].filter((k) => f[k] && f[k] !== 'none').map((k) => { const n = get({ ...f, [k]: 'none' }).length; return n ? h('span', { class: 'quiet' }, `${n.toLocaleString('en-US')} more ${n === 1 ? 'has' : 'have'} no ${{ contact: 'contact details', qual: 'stated qualification', exp: 'stated experience' }[k]}. `, h('button', { type: 'button', class: 'link', onclick: () => { f[k] = 'none'; redo(); } }, 'Show those')) : null; });
  function listView(view, title, lead, fields, get, row, noun, sheet, more) {
    const ul = h('ul', { class: 'list' }), count = h('p', { role: 'status' }), box = h('div'); let shown = 40;
    const f = F[view], all = () => view === 'professionals' ? R.people.length : R.openings.length;
    const draw = (reset = true) => {
      if (reset) shown = 40; const rows = get(f);
      count.replaceChildren(...['Showing ', h('b', {}, rows.length.toLocaleString('en-US')), ` of ${plural(all(), noun[0], noun[1])}`, rows.length < all() ? '. ' : '.', rows.length < all() ? h('a', { href: `#/${view}`, onclick: (ev) => { ev.preventDefault(); Object.assign(f, START, { reach: '9999' }); render(); } }, 'Show all') : null, ...silent(f, get, render)].filter(Boolean));
      ul.replaceChildren(...rows.slice(0, shown).map((x) => row(x)));
      box.replaceChildren(...(rows.length ? rows.length > shown ? [h('p', { class: 'empty' }, h('button', { type: 'button', onclick: () => { shown += 40; draw(false); } }, `Show ${Math.min(40, rows.length - shown)} more`))] : [] : [h('p', { class: 'empty' }, 'Nothing fits these filters. Widen the distance or clear the search.')]));
    };
    const page = [h('div', { class: 'head' }, h('div', {}, h('h1', {}, title), h('p', {}, lead)), h('div', { class: 'acts' }, more, h('button', { type: 'button', onclick: () => sheet(get(f)) }, 'Export to a spreadsheet'))), filters(view, fields, draw), h('div', { class: 'count' }, count), ul, box];
    draw(); return page;
  }

  /* ---------- Spreadsheet export: exactly the rows on screen ---------- */
  function download(name, rows) { const a = h('a', { href: URL.createObjectURL(new Blob([S.csv(rows)], { type: 'text/csv' })), download: `catalyst-${name}-${D.day}.csv` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say(`Exported ${plural(rows.length - 1, 'row')} to your Downloads folder.`); }
  const stage = (id) => store.saved[id]?.stage || '', note = (id) => store.saved[id]?.note || '';
  const jobSheet = (l) => download('employers', [['Score', 'Confidence', 'Employer', 'Job', 'Profession', 'Setting', 'Asks for', 'Experience', 'Specialty', 'Town', 'ZIP', 'Miles', 'Job type', 'Pay', 'Start', 'Apply by', 'Why', 'Next step', 'Phone', 'Email', 'Caution', 'Source', 'Last read', 'Stage', 'Note'], ...l.map((e) => [e.rate.score, e.sure[0], e.employer, e.title, S.rolesOf(e).map((r) => S.ROLES[r]).join(', '), e.setting, asks(e) || 'Not stated', exper(e) || 'Not stated', (e.specialties || []).join(', '), e.town, e.zip, e.miles, e.type, e.pay, e.start, e.deadline, topWhy(e), e.next, e.contact?.phone, e.contact?.email, e.caution, e.url, e.checked, stage(e.id), note(e.id)])]);
  const personSheet = (l) => download('professionals', [['Score', 'Name', 'Profession', 'Specialty', 'Credential', 'Town', 'ZIP', 'Miles', 'Availability', 'Where that was seen', 'Registered', 'NY license no. on record', 'Workplace phone', 'NPI', 'Source', 'Last read', 'Stage', 'Note'], ...l.map((p) => [p.rate.score, p.name, S.ROLES[p.role], p.specialty, p.credential, p.town, p.zip, p.miles, AVAIL[p.availability], p.sourceNote, p.registered, p.licenseNo, p.phone, p.npi, p.url, p.checked, stage(p.id), note(p.id)])]);
  const matchSheet = (l) => download('matches', [['Match score', 'Employer', 'Job', 'Job town', 'Professional', 'Profession', 'Professional’s town', 'Miles apart', 'Availability', 'Employer next step', 'Job source', 'Professional source'], ...l.map((m) => [m.score, m.e.employer, m.e.title, m.e.town, m.p.name, S.ROLES[m.p.role], m.p.town, m.miles, AVAIL[m.p.availability], m.e.next, m.e.url, m.p.url])]);

  /* ---------- Map ---------- */
  function map() {
    const W = 560, H = 600, a = [42.12, -75.0], b = [40.86, -73.45], x = (lon) => (lon - a[1]) / (b[1] - a[1]) * W, y = (lat) => (a[0] - lat) / (a[0] - b[0]) * H;
    const river = [[42.12, -73.91], [41.93, -73.96], [41.7, -73.94], [41.5, -74.0], [41.39, -73.95], [41.28, -73.95], [41.19, -73.94], [41.08, -73.88], [40.94, -73.91], [40.86, -73.93]];
    const near = (o) => o.at && o.at[0] < a[0] && o.at[0] > b[0] && o.at[1] > a[1] && o.at[1] < b[1], by = (list) => Object.values(Object.groupBy(list.filter(near), (o) => o.at.join()));
    const js = by(R.openings), ps = by(R.people.filter((p) => S.isNew(p, D.day)));
    return h('figure', { style: null }, g('svg', { viewBox: `0 0 ${W} ${H}`, class: 'map', role: 'group', 'aria-label': 'Openings and newly registered professionals in the Hudson Valley' },
      g('polyline', { class: 'river', points: river.map((p) => `${x(p[1])},${y(p[0])}`).join(' ') }),
      ps.map((l) => g('circle', { class: 'man', cx: x(l[0].at[1]), cy: y(l[0].at[0]), r: 5 + Math.sqrt(l.length) * 2.6 })),
      js.map((l) => { const t = l[0].town.split(',')[0], link = g('a', { href: `#/employers?q=${encodeURIComponent(t)}`, 'aria-label': `${plural(l.length, 'opening')} in ${t}` }, g('circle', { class: 'job', cx: x(l[0].at[1]), cy: y(l[0].at[0]), r: 4 + Math.sqrt(l.length) * 2.6 }), g('title', {}, `${t}: ${l.map((e) => `${e.employer}, ${e.title}`).join('; ')}`)); return link; }),
      [[41.462, -74.05, 'New Windsor', 'base', -12], [41.93, -74.0, 'Kingston', '', -14], [41.7, -73.92, 'Poughkeepsie', '', 14], [41.03, -73.76, 'White Plains', '', 14], [41.446, -74.42, 'Middletown', '', -14], [41.656, -74.69, 'Monticello', '', -10], [41.11, -74.05, 'Spring Valley', '', -14]].map(([la, lo, t, c, dx]) => g('text', { x: x(lo) + dx, y: y(la) + 4, class: c, 'text-anchor': dx < 0 ? 'end' : 'start' }, t))),
      h('figcaption', { class: 'key' }, h('span', {}, 'Openings. Select one to see them.'), h('span', { class: 'm' }, 'Newly registered professionals')));
  }

  /* ---------- Views ---------- */
  const jobFields = [['role', 'Profession', roles((id) => R.openings.filter((e) => S.rolesOf(e).includes(id)).length)], ['reach', 'Distance', REACH], ['contact', 'Contact details', [['', 'Any'], ['any', 'Phone or email'], ['phone', 'Phone'], ['email', 'Email'], ['none', 'None published']]],
    ['special', 'Specialty', (f) => [['', 'All specialties'], ...tally(R.openings.filter((e) => S.rolesOf(e).some((r) => isRole(r, f.role))).flatMap((e) => e.specialties || []))]], ['ind', 'Industry', [['', 'All industries'], ['School', 'Education: schools'], ['health', 'Healthcare: all'], ['Outpatient', 'Healthcare: outpatient clinics'], ['Hospital', 'Healthcare: hospitals'], ['Home care', 'Healthcare: home care']]], ['area', 'Area', AREA],
    ['qual', 'Qualifications', [['', 'Any'], ['license', 'Asks for a license'], ['certificate', 'Asks for a certificate'], ['degree', 'Asks for a degree'], ['diploma', 'Asks for a high school diploma'], ['cdl', 'Asks for a commercial driving license'], ['none', 'Not stated']]], ['exp', 'Experience', [['', 'Any'], ['0', 'None needed, or training given'], ['1', 'One year or more'], ['2', 'Two years or more'], ['none', 'Not stated']]],
    ['signal', 'Sign of need', SIGNALS], ['min', 'Score', mins], ['sort', 'Order', [['score', 'Best first'], ['near', 'Nearest first'], ['new', 'Newest posting first'], ['name', 'Employer name']]]];
  const folkFields = () => [['role', 'Profession', roles((id) => R.people.filter((p) => p.role === id).length)], ['reach', 'Distance', REACH], ['contact', 'Contact details', [['', 'Any'], ['phone', 'Workplace phone'], ['link', 'Link you added'], ['none', 'None on record']]],
    ['special', 'Specialty', (f) => [['', 'All specialties'], ...tally(R.people.filter((p) => isRole(p.role, f.role) && p.specialty).map((p) => p.specialty))]], ['area', 'Area', AREA], ['qual', 'Qualifications', [['', 'Any'], ['license', 'License number on record'], ['credential', 'Credential on record'], ['none', 'Neither on record']]],
    ['exp', 'Time on the registry', [['', 'Any'], ['new', 'Under six months'], ['1', 'One to five years'], ['5', 'Five to ten years'], ['10', 'Ten years or more'], ['none', 'Not known']]], ['signal', 'Show', PSIGN], ['min', 'Score', mins], ['sort', 'Order', [['score', 'Best first'], ['near', 'Nearest first'], ['new', 'Newest first'], ['name', 'First name']]]];
  const fresh1 = () => { const n = R.openings.filter((e) => fresh(e) && e.miles !== null && e.miles <= 75).length; return n ? h('p', { class: 'why' }, h('a', { href: '#/employers', onclick: () => Object.assign(F.employers, START, { signal: 'fresh' }) }, `See ${plural(n, 'new opening')} found in the last two days`)) : null; };
  const VIEWS = {
    today() {
      const local = R.openings.filter((e) => e.miles !== null && e.miles <= 75), calls = new Set(), same = (a, b) => (a.group || a.employer) === (b.group || b.employer), five = local.filter((e) => { const k = e.group || e.employer; return !calls.has(k) && calls.add(k); }).slice(0, 5).map((e) => local.filter((o) => same(o, e) && o.rate.score >= e.rate.score - 5).sort((a, b) => a.miles - b.miles)[0]), folks = R.people.filter((p) => p.miles !== null && p.miles <= 60), open = folks.filter((p) => p.availability !== 'unknown').slice(0, 5), show = open.length ? [...open, ...folks.filter((p) => !open.includes(p))].slice(0, 5) : folks.slice(0, 5);
      return [h('div', { class: 'split' }, h('section', {}, h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Start with these five calls'), h('p', {}, `Picked from ${plural(local.length, 'opening')} within 75 miles of New Windsor. One call per employer. Each says why, and links to where we read it.`))), h('ul', { class: 'list' }, five.map((e) => jobRow(e, 'today'))), fresh1(),
        h('p', { class: 'why' }, h('a', { href: '#/employers' }, `See all ${plural(local.length, 'opening')} nearby`))), h('section', { 'aria-label': 'Map' }, map())),
        h('section', { class: 'block' }, h('h2', {}, 'Professionals to look up first'), h('p', {}, 'They registered in the last six months. That often means a new graduate, but nobody here has said they want a job. Look them up and ask.'), h('ul', { class: 'list' }, show.map((p) => personRow(p, 'today'))), h('p', { class: 'why' }, h('a', { href: '#/professionals' }, `See all ${plural(R.people.length, 'professional')}`))),
        h('section', { class: 'block' }, h('h2', {}, 'Where openings meet new professionals'), h('p', {}, 'Openings today beside people who registered in the last six months. A high first number with a low second one is where a good candidate is worth most.'), market())];
    },
    employers: () => listView('employers', 'Employers that are hiring', 'One line per opening. The same job posted several times counts once.', jobFields, jobs, (e) => jobRow(e), ['opening'], jobSheet),
    professionals: () => listView('professionals', 'Professionals nearby', 'From the public federal registry, plus anyone you add. When you see someone who says they are open to work, add them here and they rise to the top.', folkFields(), folk, (p) => personRow(p), ['professional'], personSheet, h('button', { type: 'button', class: 'main', onclick: () => addForm() }, 'Add a professional')),
    matches() {
      const f = F.matches, box = h('div'), count = h('p', { role: 'status' }); let current = [];
      const draw = () => {
        const ok = new Set(jobs({ ...f, min: '0', sort: 'score' }).map((e) => e.id)), by = new Map(); current = R.matches.filter((m) => ok.has(m.e.id) && isRole(m.p.role, f.role) && m.score >= +f.min);
        for (const m of current) { if (!by.has(m.e.id)) by.set(m.e.id, []); by.get(m.e.id).push(m); }
        const groups = [...by.values()].sort((a, b) => f.sort === 'near' ? (a[0].e.miles ?? 9999) - (b[0].e.miles ?? 9999) : b[0].score - a[0].score);
        count.replaceChildren(h('b', {}, current.length.toLocaleString('en-US')), ` possible matches across `, h('b', {}, String(groups.length)), groups.length === 1 ? ' opening.' : ' openings.');
        box.replaceChildren(...(groups.length ? groups.slice(0, 40).map((l) => { const e = l[0].e; return h('article', { class: 'match' }, h('div', {}, h('h3', {}, h('a', { href: `#/matches/${e.id}` }, e.employer)), h('p', { class: 'meta' }, [e.title, e.town].join(', ')), h('p', { class: 'why' }, topWhy(e)), h('p', { class: 'do' }, e.next)), h('div', {}, h('p', { class: 'meta' }, l.length > 4 ? `Best 4 of ${l.length} professionals` : plural(l.length, 'professional')), pairs(l.slice(0, 4), 'p', 'matches'))); }) : [h('p', { class: 'empty' }, 'No match fits these filters. Widen the distance or clear the search.')]));
      };
      const page = [h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Who could fill which opening'), h('p', {}, 'Same profession, no more than 45 miles apart. A match is a reason to make two calls. It does not mean the person is available.')), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => matchSheet(current) }, 'Export to a spreadsheet'))), filters('matches', jobFields.map((x) => x[0] === 'sort' ? ['sort', 'Order', x[2].slice(0, 2)] : x), draw), h('div', { class: 'count' }, count), box]; draw(); return page;
    },
    saved() {
      const ids = Object.keys(store.saved), es = R.openings.filter((e) => ids.includes(e.id)), ps = R.people.filter((p) => ids.includes(p.id)), gone = ids.length - es.length - ps.length;
      const line = (x, row) => { const li = row(x, 'saved'), s = store.saved[x.id]; const sel = h('select', { 'aria-label': `Stage for ${x.employer || x.name}`, onchange: (ev) => { s.stage = ev.target.value; keep(); } }, STAGES.map((t) => h('option', {}, t))); sel.value = s.stage; li.children[1].append(h('div', { class: 'why save' , style: null }, sel, s.note ? h('p', {}, `Note: ${s.note}`) : null)); li.children[1].lastChild.className = 'stage'; return li; };
      return [h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Saved'), h('p', {}, 'Your own list, kept in this browser on this computer.')), h('div', { class: 'acts' }, es.length ? h('button', { type: 'button', onclick: () => jobSheet(es) }, 'Export employers') : null, ps.length ? h('button', { type: 'button', onclick: () => personSheet(ps) }, 'Export professionals') : null)),
        ids.length ? null : h('p', { class: 'empty' }, 'Nothing saved yet. Press Save beside an opening or a professional to follow them here.'),
        es.length ? h('section', {}, h('h2', {}, 'Employers'), h('ul', { class: 'list' }, es.map((e) => line(e, jobRow)))) : null, ps.length ? h('section', { class: es.length ? 'block' : '' }, h('h2', {}, 'Professionals'), h('ul', { class: 'list' }, ps.map((p) => line(p, personRow)))) : null,
        gone > 0 ? h('p', { class: 'empty' }, `${plural(gone, 'saved record')} no longer on the source.`) : null].filter(Boolean);
    },
    method() {
      const row = (a, b, c) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b), h('td', {}, c));
      return [h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'How it works'), h('p', {}, 'Every opening and every professional gets up to 100 points. Open any record to see each point and where it came from.'))),
        h('div', { class: 'scroll' }, h('table', { class: 'words' }, h('thead', {}, h('tr', {}, ['Points', 'For an opening', 'For a professional'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {},
          row('Up to 30', 'Urgency. Past its start date, needed right away, posted again, someone on leave.', 'Signs of being available. Full points only when they said so themselves.'), row('Up to 25', 'Fit. The professions you put first, then distance and people nearby.', 'Fit. Profession, openings nearby, specialty.'), row('Up to 20', 'Value. Agency budget, several openings, temporary work, extra pay to hire.', 'Choice. How many openings they could take.'), row('Up to 15', 'Evidence. The employer’s own page, read recently, with a date.', 'Evidence. Registry record and a license number.'), row('Up to 10', 'Contact. A public office phone or hiring email.', 'Contact. A workplace phone on the public record.')))),
        h('div', { class: 'prose block' }, h('h2', {}, 'What the labels mean'), h('ul', {}, h('li', {}, h('b', {}, 'Verified: '), 'we read it on the page we link to.'), h('li', {}, h('b', {}, 'Our estimate: '), 'it follows from the facts, but nobody said it.'), h('li', {}, h('b', {}, 'Not available: '), 'the source does not say. It earns no points. Ask on the call.'), h('li', {}, h('b', {}, 'Added by you: '), 'you typed it in.'))),
        h('div', { class: 'prose block' }, h('h2', {}, 'What it reads'), h('ul', {}, h('li', {}, 'A New York school job board: rehabilitation jobs across the state, and every other profession on the list in and around the Hudson Valley.'), h('li', {}, 'The careers page of a clinic group.'), h('li', {}, `The federal provider registry: ${D.registry.toLocaleString('en-US')} records for health professions nearby. The list shows the newest, and some longer-registered people for each profession.`), h('li', {}, 'Three records found by hand in a school budget, a job posting and local news.'))),
        h('div', { class: 'prose block' }, h('h2', {}, 'Professions it covers'), h('ul', {}, FIELDS.map((fd) => h('li', {}, h('b', {}, `${fd}: `), D.professions.filter((p) => p.field === fd).map((p) => p.plural.toLowerCase()).join(', '), '.'))), h('p', {}, 'One short list sets this. Professions can be added, removed or put first.')),
        h('div', { class: 'prose block' }, h('h2', {}, 'What it does not do yet'), h('ul', {}, h('li', {}, 'It does not read LinkedIn. LinkedIn does not allow that. You add the people you find there.'), h('li', {}, 'It does not know who wants a new job. The registry shows who is registered, not who is looking. Time on the registry is a guide to experience, not proof of it.'), h('li', {}, 'It does not cover every employer. Hospitals, most private clinics and employers outside schools and healthcare are still to be added.'), h('li', {}, 'The registry lists health professions only. For the others you add people yourself.'), h('li', {}, 'Confirm every license with New York State before a placement.'), D.capped.length ? h('li', {}, `The registry stops at 1,200 records a search, so these counts are low: ${D.capped.join(', ')}.`) : null))];
    },
  };
  let showing = FIELDS[0];
  function market() {
    const box = h('div', { class: 'scroll' }), n = (a, r, l, f) => l.filter((x) => x.area === a && f(x).includes(r)).length, recent = R.people.filter((p) => S.isNew(p, D.day));
    const draw = () => { const cols = D.professions.filter((p) => p.field === showing && p.registry); box.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Openings / new professionals'), cols.map((c) => h('th', { scope: 'col' }, c.plural)))), h('tbody', {}, areas.map((a) => h('tr', {}, h('th', { scope: 'row' }, a), cols.map((c) => h('td', {}, `${n(a, c.id, R.openings, S.rolesOf)} / ${n(a, c.id, recent, (p) => [p.role])}`))))))); };
    const s = h('select', { onchange: (ev) => { showing = ev.target.value; draw(); } }, FIELDS.filter((fd) => D.professions.some((p) => p.field === fd && p.registry)).map((fd) => h('option', { value: fd }, fd))); s.value = showing; draw(); return h('div', {}, h('label', { class: 'one' }, 'Field', s), box);
  }
  const pairs = (l, side, back) => h('ul', { class: 'pairs' }, l.map((m) => h('li', {}, h('a', { href: `#/${back}/${m[side].id}` }, h('b', {}, String(m.score)), h('div', {}, side === 'p' ? m.p.name : `${m.e.employer}, ${m.e.town}`, h('br'), h('span', {}, side === 'p' ? `${S.ROLES[m.p.role]}, ${m.p.town}, ${m.miles} miles from the job. ${AVAIL[m.p.availability]}.` : `${m.e.title}, ${m.miles} miles apart`))))));

  /* ---------- Profile ---------- */
  const breakdown = (r) => r.factors.map((f) => h('div', { class: 'factor' }, h('div', { class: 'bar' }, h('span', {}, f.label), fill(f.points, f.max, '130px'), h('span', {}, `${f.points} of ${f.max}`)), h('ul', { class: 'reasons' }, f.reasons.map((x) => h('li', {}, h('b', {}, x.points > 0 ? `+${x.points}` : String(x.points).replace('-', '−')), h('span', {}, x.text), h('span', { class: `tag ${x.basis}` }, BASIS[x.basis]))))));
  /* [name, value, how we know it]. A name with a third entry is always shown, so a gap is visible. */
  const facts = (rows) => h('dl', { class: 'facts' }, rows.filter((x) => x[1] || x[2]).map(([k, v, basis]) => [h('dt', {}, k), h('dd', {}, v ? h('span', {}, v) : h('span', { class: 'none' }, 'Not stated'), basis === 'plain' ? null : h('span', { class: `tag ${v ? basis || 'verified' : 'unknown'}` }, BASIS[v ? basis || 'verified' : 'unknown']))]));
  function profile(id, back) {
    const e = R.openings.find((x) => x.id === id || x.postings.some((y) => y.id === id)), p = e ? null : R.people.find((x) => x.id === id), x = e || p, d = $('profile'); if (!x) return false;
    const name = e ? e.employer : p.name, close = h('button', { type: 'button', onclick: () => d.close() }, 'Close'), ms = R.matches.filter((m) => (e ? m.e : m.p).id === x.id);
    const noteBox = h('textarea', { rows: 3, onchange: (ev) => { store.saved[x.id] ||= { stage: STAGES[0], on: D.day }; store.saved[x.id].note = ev.target.value.trim(); keep(); nav(); const b = d.querySelector('.phead .save'); b.setAttribute('aria-pressed', 'true'); b.textContent = 'Saved'; } }); noteBox.value = note(x.id);
    const linkedin = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${p?.name || ''} ${p ? S.ROLES[p.role] : ''}`.trim())}`;
    const quotes = e ? e.postings.flatMap((o) => o.signals).filter((s, i, a) => s.quote && a.findIndex((y) => y.k === s.k && y.quote === s.quote) === i) : [];
    const needs = e ? [...(e.quals || []).map((q) => q.quote), e.yearsQuote].filter((t, i, a) => t && a.indexOf(t) === i) : [];
    d.replaceChildren(h('header', { class: 'phead' }, h('div', { class: 'x' }, close, saveButton(x.id, name)), h('h2', { id: 'p-title' }, name), h('p', {}, e ? `${e.title}, ${e.town}` : `${S.ROLES[p.role]}, ${p.town}`)), h('div', { class: 'pbody' },
      h('section', { class: 'next' }, h('h3', {}, 'Next step'), h('p', {}, e ? e.next : p.availability !== 'unknown' ? 'Reach out now, then confirm the license with the state.' : 'Look them up, then ask whether they are open to work.'), p && !p.link ? h('p', {}, out(linkedin, 'Look them up on LinkedIn')) : null, p?.link ? h('p', {}, out(p.link, 'Open their page')) : null),
      e?.caution ? h('p', { class: 'care' }, e.caution) : null, p && p.availability === 'unknown' ? h('p', { class: 'care' }, 'They have not said they want a new job. The registry only shows that they registered.') : null,
      h('section', {}, h('div', { class: 'big' }, h('strong', {}, String(x.rate.score)), h('p', {}, e ? `Confidence: ${e.sure[0].toLowerCase()}. ${e.sure[1]}` : p.availability === 'unknown' ? 'Points for being worth a look. Availability is not known.' : 'They said they are available, so they rank high.')), breakdown(x.rate)),
      e ? h('section', {}, h('h3', {}, 'What we read'), quotes.map((s) => h('blockquote', { class: 'quote' }, h('p', {}, s.text), h('p', {}, `“${s.quote}”`))), needs.length ? h('blockquote', { class: 'quote' }, h('p', {}, 'What it asks for'), needs.map((t) => h('p', {}, `“…${t}…”`))) : null, h('p', {}, e.postings.map((o, i) => [out(o.url, e.postings.length > 1 ? `Open posting ${i + 1}` : 'Open the source'), i < e.postings.length - 1 ? ', ' : '']))) : null,
      h('section', {}, h('h3', {}, 'Details'), facts(e ? [['Profession', S.rolesOf(e).map((r) => S.ROLES[r]).join(', ')], ['Specialty', (e.specialties || []).join(', '), 'verified'], ['Industry', e.setting === 'School' ? 'Education, school' : `Healthcare, ${e.setting.toLowerCase()}`], ['Qualifications', e.quals?.length ? `Asks for ${asks(e)}` : '', 'verified'], ['Experience', exper(e) && exper(e)[0].toUpperCase() + exper(e).slice(1), 'verified'], ['Kind of job', ({ Regular: 'Regular staff job', Temporary: 'Temporary cover', Contract: 'Contract with an agency', 'Substitute list': 'Standing substitute list' }[e.type] || e.type) + (e.partTime ? ', part-time offered' : '')], ['Pay', e.pay, 'verified'], ['Starts', e.start && date(e.start), 'verified'], ['Apply by', e.deadline && date(e.deadline)], ['Posted', e.posted && date(e.posted), 'verified'], ['Address', e.address], ['Distance', away(e) + (e.townOnly ? ', measured from the town' : ', in a straight line'), 'inferred'], ['Who to ask', e.contact?.office], ['Phone', e.contact?.phone, 'verified'], ['Email', e.contact?.email, 'verified'], ['Last read', date(e.checked), 'plain']]
        : (() => { const own = p.manual ? 'added' : 'verified'; return [['Profession', S.ROLES[p.role], own], ['Specialty', p.specialty, own], ['Credential', p.credential, 'verified'], ['Town', p.town, own], ['Distance', `${away(p)}, in a straight line`, 'inferred'], ['Availability', p.availability === 'unknown' ? '' : AVAIL[p.availability], 'added'], ['Seen on', p.sourceNote && p.sourceNote, p.sourceNote && 'added'], ['Registered', p.registered && date(p.registered), 'verified'], ['NY license no.', p.licenseNo || (p.license ? 'You marked it as confirmed' : ''), p.licenseNo ? 'verified' : 'added'], ['Workplace', p.worksAt ? `Same address as ${p.worksAt}` : { shared: 'Shares an address with other professionals', listed: 'Listed, nobody else we read is there' }[p.workplace], 'inferred'], ['Workplace phone', p.phone, own], ['Personal email or phone', '', 'unknown'], ['Last read', date(p.checked), 'plain']]; })()), p?.url ? h('p', { class: 'why' }, out(p.url, 'Open the registry record')) : null, p && !p.manual ? h('p', { class: 'why' }, out('https://eservices.nysed.gov/professions/verification-search', 'Check the license with New York State')) : null),
      ms.length ? h('section', {}, h('h3', {}, e ? 'Professionals who may fit' : 'Openings that may fit'), pairs(ms.slice(0, 6), e ? 'p' : 'e', back)) : null,
      h('section', {}, h('label', {}, 'Your note', noteBox)), p?.manual ? h('p', {}, h('button', { type: 'button', onclick: () => { store.added = store.added.filter((y) => y.id !== p.id); delete store.saved[p.id]; keep(); rerun(); drawn = ''; d.close(); } }, 'Remove this person')) : null));
    if (!d.open) d.showModal(); d.scrollTop = 0; close.focus(); return true;
  }
  $('profile').addEventListener('close', () => { const r = route(); if (r.id) { location.hash = `#/${r.view}`; } });
  $('profile').addEventListener('click', (ev) => { if (ev.target === $('profile')) $('profile').close(); });

  /* ---------- Add a therapist seen elsewhere ---------- */
  function addForm() {
    const d = $('add'), err = h('p', { class: 'err wide', role: 'alert' }), inp = (n, label, props = {}, wide) => h('label', { class: wide ? 'wide' : '' }, label, h('input', { name: n, ...props })), sel = (n, label, opts) => h('label', {}, label, h('select', { name: n }, opts.map(([v, t]) => h('option', { value: v }, t))));
    const form = h('form', { novalidate: true, onsubmit: (ev) => {
      ev.preventDefault(); const v = Object.fromEntries(new FormData(form)), name = v.name.trim(), fail = (t, n) => { err.textContent = t; form.elements[n].focus(); };
      if (!name) return fail('Add their name.', 'name'); if (!/^\d{5}$/.test(v.zip)) return fail('Add a five-digit ZIP code.', 'zip'); const at = D.geo[v.zip]; if (!at) return fail('We do not know that ZIP code. Use one in the Hudson Valley.', 'zip');
      if (v.link && !/^https:\/\//.test(v.link)) return fail('The link must start with https://', 'link'); if (v.availability !== 'unknown' && !v.where.trim()) return fail('Say where you saw that they are available.', 'where');
      const twin = R.people.find((p) => S.same(p.name, name) && p.role === v.role);
      if (twin?.manual) return fail('You already added this person.', 'name');
      const area = areas.find((a) => D.candidates.some((c) => c.area === a && c.zip.slice(0, 3) === v.zip.slice(0, 3))) || 'Outside the Hudson Valley';
      const p = { ...(twin ? { registered: twin.registered, licenseNo: twin.licenseNo, npi: twin.npi, url: twin.url, specialty: twin.specialty } : {}), id: `me-${Date.now()}`, manual: true, name, role: v.role, zip: v.zip, town: `ZIP ${v.zip}`, at, miles: S.miles(D.base, at), area, availability: v.availability, sourceNote: v.where.trim(), link: v.link, license: form.elements.license.checked || !!twin?.license, phone: v.phone.trim(), workplace: '', checked: D.day };
      if (v.specialty.trim()) p.specialty = v.specialty.trim(); if (twin) { p.replaces = twin.id; D.candidates = D.candidates.filter((c) => c.id !== twin.id); }
      store.added.push(p); store.saved[p.id] = { stage: STAGES[0], note: '', on: D.day }; keep(); rerun(); drawn = ''; d.close(); say(twin ? `${name} was already in the registry list, so we joined the two records.` : `${name} is added and saved.`); location.hash = `#/professionals/${p.id}`;
    } }, inp('name', 'Name', { autocomplete: 'off' }), sel('role', 'Profession', D.professions.map((p) => [p.id, p.label])), inp('zip', 'ZIP code', { inputmode: 'numeric', maxlength: 5 }), sel('availability', 'Are they available?', [['open', 'Says open to work'], ['ending', 'Contract is ending'], ['unknown', 'Not known']]), inp('where', 'Where did you see it?', { placeholder: 'Their LinkedIn page, December 30' }, true), inp('link', 'Link to their page (optional)', { type: 'url' }, true), inp('specialty', 'Specialty (optional)'), inp('phone', 'Phone they gave you (optional)', { type: 'tel' }), h('label', { class: 'wide check' }, h('span', {}, h('input', { type: 'checkbox', name: 'license' }), ' I checked their New York license')), err, h('div', { class: 'acts wide' }, h('button', { class: 'main' }, 'Add professional'), h('button', { type: 'button', onclick: () => d.close() }, 'Cancel')));
    d.replaceChildren(h('h2', { id: 'a-title' }, 'Add a professional'), h('p', { class: 'meta' }, 'It stays in this browser. Nothing is sent.'), form); d.showModal(); form.elements.name.focus();
  }

  /* ---------- Routes ---------- */
  const TABS = [['today', 'Today'], ['employers', 'Employers'], ['professionals', 'Professionals'], ['matches', 'Matches'], ['saved', 'Saved'], ['method', 'How it works']];
  function route() { const [path, query] = location.hash.replace(/^#\/?/, '').split('?'), [view, id] = path.split('/'); return { view: VIEWS[view] ? view : 'today', id: id && decodeURIComponent(id), q: new URLSearchParams(query || '').get('q') }; }
  function nav() { const r = route(), n = Object.keys(store.saved).length; $('nav').replaceChildren(...TABS.map(([v, t]) => h('a', { href: `#/${v}`, 'aria-current': v === r.view ? 'page' : null }, v === 'saved' && n ? `${t} (${n})` : t))); }
  let drawn = '', from = null;
  function render() { const r = route(); if (r.q !== null && F[r.view]) Object.assign(F[r.view], START, { q: r.q, reach: '9999' }); if (r.q !== null) history.replaceState(null, '', `#/${r.view}`); drawn = r.view; $('main').replaceChildren(...VIEWS[r.view]().filter(Boolean)); nav(); document.title = `${TABS.find((t) => t[0] === r.view)[1]}: Catalyst Staffing`; }
  function go() { const r = route(); if (r.view !== drawn || r.q !== null || (r.view === 'saved' && !r.id)) { const same = r.view === drawn; render(); if (!same) window.scrollTo(0, 0); } nav(); if (r.id) { from ||= document.activeElement; if (!profile(r.id, r.view)) say('That record is no longer on its source.'); } else { if ($('profile').open) $('profile').close(); if (from?.isConnected) from.focus({ preventScroll: true }); from = null; } }
  for (const p of store.added) if (p.replaces) D.candidates = D.candidates.filter((c) => c.id !== p.replaces);
  rerun(); addEventListener('hashchange', go); go();

  /* ---------- Fresh records: only when the small local server is running ---------- */
  $('read').textContent = `Read ${new Date(D.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
  if (D.problems.length) say(D.problems.join(' '));
  if (location.protocol === 'http:') fetch('/api/status').then((r) => r.json()).then((s) => { $('refresh').hidden = false; if (s.running) wait(); }).catch(() => {});
  function wait() { const b = $('refresh'); b.disabled = true; b.textContent = 'Reading the sources'; say('Reading the public sources again. This can take a minute or two. You can keep working.'); const t = setInterval(async () => { const s = await fetch('/api/status').then((r) => r.json()).catch(() => null); if (!s || s.running) return; clearInterval(t); b.disabled = false; b.textContent = 'Check for new openings'; if (s.error) say(s.error); else { sessionStorage.setItem('fresh', s.message); location.reload(); } }, 2000); }
  $('refresh').addEventListener('click', async () => { const r = await fetch('/api/refresh', { method: 'POST', headers: { 'X-Catalyst': '1' } }).catch(() => null); if (r?.ok) wait(); else say('The check could not start. Close this window and open the prototypes again.'); });
  if (sessionStorage.getItem('fresh')) { say(sessionStorage.getItem('fresh')); sessionStorage.removeItem('fresh'); }
})();
