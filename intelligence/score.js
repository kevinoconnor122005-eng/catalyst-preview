/* Scoring for the staffing prototype. Pure functions: records in, points and reasons out. The browser and the tests use this same file.
   Every reason is "verified" (a source we read), "inferred" (a careful guess) or "unknown" (no points). */
(function (root) {
  const WEIGHTS = { urgency: 30, fit: 25, value: 20, evidence: 15, contact: 10 };
  const LABELS = { urgency: 'Urgency', fit: 'Fit for a placement', value: 'Value to Catalyst', evidence: 'Quality of the evidence', contact: 'Can you reach them' };
  const PERSON = { urgency: 'Signs of being available', fit: 'Fit for open jobs', value: 'Choice of placements', evidence: 'Quality of the evidence', contact: 'Can you reach them' };
  const ROLES = {}, PLURAL = {}, PRIORITY = {}, FIELD = {}, LISTED = {};         // filled from the professions list, so a new profession needs no change here
  const use = (list) => { for (const p of list || []) { ROLES[p.id] = p.label; PLURAL[p.id] = p.plural; PRIORITY[p.id] = p.first; FIELD[p.id] = p.field; LISTED[p.id] = p.registry; } };
  const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
  const miles = (a, b) => { if (!a || !b) return null; const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return Math.round(3958.8 * 2 * Math.asin(Math.sqrt(h))); };
  const why = (points, text, basis = 'verified', url = '') => ({ points, text, basis, url });
  const has = (e, k) => e.signals.find((s) => s.k === k);
  const isNew = (p, day) => !!p.registered && days(p.registered, day) <= 180;
  const rolesOf = (e) => e.roles || [e.role];
  const close = (n) => n === null ? why(0, 'We could not place it on the map.', 'unknown') : n <= 15 ? why(10, `${n} miles from New Windsor, in a straight line.`, 'inferred') : n <= 30 ? why(8, `${n} miles from New Windsor, in a straight line.`, 'inferred') : n <= 60 ? why(5, `${n} miles from New Windsor, in a straight line.`, 'inferred') : n <= 100 ? why(2, `${n} miles from New Windsor, in a straight line.`, 'inferred') : why(0, `${n} miles from New Windsor, outside daily travel.`, 'inferred');

  function total(reasons, labels) {
    const factors = Object.keys(WEIGHTS).map((k) => ({ key: k, label: labels[k], max: WEIGHTS[k], reasons: reasons[k], points: Math.max(0, Math.min(WEIGHTS[k], reasons[k].reduce((n, r) => n + r.points, 0))) }));
    return { score: factors.reduce((n, f) => n + f.points, 0), factors };
  }

  /* The same employer advertising the same role in the same place is one opportunity. The extra postings are evidence of need. */
  function merge(list) {
    const groups = new Map();
    for (const e of list) {
      const plain = e.title.toLowerCase().replace(/\d+|[^a-z ]/g, ' ').replace(/\b(full|part|time|or|the|and|lts|fte|year|school|month|positions?|continuous|recruitment|outpatient)\b/g, ' ').replace(/\s+/g, ' ').trim();
      const spot = (e.address || '').match(/^[\d-]+/)?.[0] || '';
      const key = [e.employer, e.role, plain, e.kind, e.type === 'Temporary' ? e.id : '', e.zip, spot].join('|');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    }
    return [...groups.values()].map((g) => {
      if (g.length === 1) return { ...g[0], postings: [g[0]] };
      const lead = [...g].sort((a, b) => (a.start || '9').localeCompare(b.start || '9') || a.id.localeCompare(b.id))[0], seen = new Set(), signals = [];
      for (const s of g.flatMap((e) => e.signals)) if (!seen.has(s.k)) { seen.add(s.k); signals.push(s); }
      const late = g.flatMap((e) => e.signals.filter((s) => s.k === 'overdue')).length ? lead.signals.find((s) => s.k === 'overdue') : null;
      const quals = []; for (const q of g.flatMap((e) => e.quals || [])) if (!quals.some((x) => x.k === q.k)) quals.push(q);
      const told = [lead, ...g].find((e) => e.years !== null && e.years !== undefined);
      return { ...lead, quals, years: told ? told.years : null, yearsQuote: told ? told.yearsQuote : '', specialties: [...new Set(g.flatMap((e) => e.specialties || []))], signals: signals.map((s) => s.k === 'overdue' && late ? late : s), pay: lead.pay || g.find((e) => e.pay)?.pay || '', postings: g };
    });
  }

  function employer(e, ctx) {
    const f = { urgency: [], fit: [], value: [], evidence: [], contact: [] }, today = ctx.day;
    const asap = has(e, 'asap'), late = has(e, 'overdue');
    if (asap) f.urgency.push(why(12, asap.text, 'verified', asap.url));
    if (late) { const n = days(e.start, today); f.urgency.push(why(n >= 180 ? 15 : n >= 90 ? 12 : 8, `Still advertised ${n} days after its start date.`, 'verified', late.url)); }
    if (e.start && days(today, e.start) >= 0 && days(today, e.start) <= 45) f.urgency.push(why(9, `The job starts in ${days(today, e.start)} days.`, 'verified', e.url));
    if (e.type === 'Temporary') f.urgency.push(why(7, 'Someone is away, so the need has a date on it.', 'inferred', e.url));
    if (e.postings.length > 1) f.urgency.push(why(e.postings.length > 2 ? 9 : 6, `Advertised ${e.postings.length} times for the same role.`, 'verified', e.url));
    if (has(e, 'openended')) f.urgency.push(why(4, has(e, 'openended').text, 'verified', e.url));
    if (e.deadline && days(today, e.deadline) >= 0 && days(today, e.deadline) <= 21) f.urgency.push(why(3, `Applications close in ${days(today, e.deadline)} days.`, 'verified', e.url));
    if (e.vacancies) f.urgency.push(why(15, `Its own document lists ${e.vacancies} unfilled therapy jobs.`, 'verified', e.url));
    if (has(e, 'opening')) f.urgency.push(why(5, 'It opened in the last three months.', 'verified', e.url));
    const many = ctx.openings.filter((o) => (o.group || o.employer) === (e.group || e.employer) && o.role === e.role).length;
    if (many >= 5) f.urgency.push(why(many >= 10 ? 10 : 7, `${e.group || 'The same employer'} is advertising ${many} openings for this role at once.`, 'verified', e.url));
    if (!f.urgency.length) f.urgency.push(why(0, 'Nothing on the posting says it is urgent.', 'unknown'));

    const roles = rolesOf(e), lead = Math.max(...roles.map((r) => PRIORITY[r]));
    f.fit.push(why(lead, `${roles.map((r) => PLURAL[r]).join(', ')}.`), close(e.miles));
    const around = ctx.people.filter((p) => roles.includes(p.role) && (miles(p.at, e.at) ?? 999) <= 30), near = around.filter((p) => isNew(p, today)).length;
    f.fit.push(near >= 5 ? why(5, `${near} people newly registered in this profession within 30 miles.`) : near ? why(3, `${near} newly registered in this profession within 30 miles.`) : around.length ? why(2, `${around.length} listed in this profession within 30 miles, none of them new.`) : roles.some((r) => LISTED[r]) ? why(0, 'Nobody listed in this profession within 30 miles.', 'unknown') : why(0, 'The federal registry does not list this profession. Add people you know.', 'unknown'));
    if (/resident/.test(e.caution || '')) f.fit.push(why(-8, e.caution, 'verified', e.url)); else if (/civil service/.test(e.caution || '')) f.fit.push(why(-3, e.caution, 'verified', e.url));

    if (e.budget) f.value.push(why(16, `$${e.budget.toLocaleString('en-US')} is set aside for agency therapists in its proposed budget.`, 'verified', e.url));
    if (e.type === 'Temporary' || e.type === 'Contract') f.value.push(why(8, 'Temporary work suits a contract placement.', 'inferred', e.url));
    if (has(e, 'multi')) f.value.push(why(5, has(e, 'multi').text, 'verified', e.url));
    const b = has(e, 'bonus'); if (b) f.value.push(why(/\$/.test(b.text) ? 5 : 3, `${b.text} It already pays extra to hire.`, 'verified', b.url));
    if (e.type === 'Substitute list') f.value.push(why(4, 'A standing substitute list points to a steady need for cover.', 'inferred', e.url));
    const more = ctx.openings.filter((o) => o.id !== e.id && (o.group || o.employer) === (e.group || e.employer)).length;
    if (more >= 2) f.value.push(why(more >= 5 ? 7 : 4, `One relationship: ${more} more openings with ${e.group || 'the same employer'}.`, 'verified', e.url));
    if (!f.value.length) f.value.push(why(0, 'Nothing shows yet that it pays agencies.', 'unknown'));

    const own = !/news/i.test(e.source), age = days(e.checked, today);
    f.evidence.push(why(own ? 6 : 3, own ? 'From the employer’s own page or document.' : 'From local news.', 'verified', e.url));
    f.evidence.push(age <= 2 ? why(5, 'Read today.') : age <= 14 ? why(3, `Read ${age} days ago.`) : why(0, `Last read ${age} days ago. Check it again.`));
    f.evidence.push(e.posted ? why(days(e.posted, today) <= 90 ? 4 : 2, `Dated ${e.posted}.`, 'verified', e.url) : why(0, 'The posting does not say when it was first published.', 'unknown'));

    const c = e.contact || {};
    if (c.phone) f.contact.push(why(5, `Public office phone: ${c.phone}.`, 'verified', e.url));
    if (c.email) f.contact.push(why(4, `Public hiring email: ${c.email}.`, 'verified', e.url));
    if (!c.phone && !c.email) f.contact.push(why(3, `${c.office || 'The posting'} is the way in. No direct contact found.`, 'inferred'));
    return total(f, LABELS);
  }

  /* How sure we are. Kept apart from the score, so a well-documented but quiet job does not rise. */
  function confidence(e) {
    const strong = e.signals.filter((s) => s.quote && ['asap', 'overdue', 'temporary', 'agency', 'multi', 'bonus'].includes(s.k)).length;
    if (/news/i.test(e.source)) return ['Low', 'A reason to say hello. No opening was found.'];
    if (e.kind === 'Agency budget') return ['High', 'The district’s own budget document says so.'];
    return strong ? ['High', 'The employer’s own posting says so.'] : ['Medium', 'The job is advertised, with no extra sign of need.'];
  }

  function person(p, ctx) {
    const f = { urgency: [], fit: [], value: [], evidence: [], contact: [] }, n = p.registered ? days(p.registered, ctx.day) : null;
    if (p.availability === 'open') f.urgency.push(why(30, `Says they are open to work. Source: ${p.sourceNote || 'your note'}.`, 'added'));
    else if (p.availability === 'ending') f.urgency.push(why(24, `Contract is ending. Source: ${p.sourceNote || 'your note'}.`, 'added'));
    else {
      if (n > 180) f.urgency.push(why(0, `On the national registry since ${p.registered.slice(0, 4)}. Probably working already.`, 'inferred', p.url));
      else if (n !== null) f.urgency.push(why(n <= 30 ? 11 : n <= 90 ? 8 : 5, `Joined the national registry ${n} days ago. Often a new graduate.`, 'inferred', p.url));
      if (p.workplace === 'none') f.urgency.push(why(4, 'No workplace on the registry record yet.', 'inferred', p.url));
      if (p.worksAt) f.urgency.push(why(-8, `The record lists an address of ${p.worksAt}. Probably has a job there.`, 'inferred', p.url));
      else if (p.workplace === 'shared') f.urgency.push(why(-3, 'The record lists an address that other professionals share. May already have a job.', 'inferred', p.url));
      f.urgency.push(why(0, 'They have not said they want a new job. Ask first.', 'unknown'));
    }
    const jobs = ctx.openings.filter((e) => rolesOf(e).includes(p.role)), near = (d) => jobs.filter((e) => (miles(p.at, e.at) ?? 999) <= d).length, a = near(30), b = near(60);
    f.fit.push(why(PRIORITY[p.role], `${ROLES[p.role]}.`), a >= 5 ? why(10, `${a} openings in this profession within 30 miles.`) : a ? why(6, `${a} opening${a > 1 ? 's' : ''} in this profession within 30 miles.`) : why(0, 'No opening in this profession within 30 miles today.', 'unknown'));
    if (p.specialty) f.fit.push(why(5, `Lists a specialty: ${p.specialty.toLowerCase()}.`, 'verified', p.url));
    f.value.push(why(Math.min(14, b * 2), `${b} opening${b === 1 ? '' : 's'} within 60 miles.`));
    if (jobs.some((e) => has(e, 'newgrad') && (miles(p.at, e.at) ?? 999) <= 30) && isNew(p, ctx.day)) f.value.push(why(6, 'A nearby employer says new graduates are welcome.'));
    f.evidence.push(p.manual ? why(p.sourceNote ? 9 : 4, p.sourceNote ? 'Seen by you, with a note of where.' : 'Added by you.', 'added') : why(7, 'From the federal provider registry, read today.', 'verified', p.url), p.license ? why(8, 'A New York license number is on the record. Confirm it with the state.', 'verified', p.url) : why(0, 'No New York license number on the record yet.', 'unknown'));
    f.contact.push(p.phone ? why(7, p.manual ? `Phone: ${p.phone}.` : `Workplace phone on the public record: ${p.phone}.`, p.manual ? 'added' : 'verified', p.url) : p.link ? why(6, 'You have a link to their page.', 'added') : why(3, 'No workplace phone. Look them up by name and town.', 'inferred'));
    return total(f, PERSON);
  }

  function match(e, p) {
    const d = miles(e.at, p.at);
    if (!rolesOf(e).includes(p.role) || d === null || d > 45 || e.kind === 'New clinic') return null;
    if (/director/i.test(e.title) && isNew(p, p.checked)) return null;               // a leadership job is not for someone who just registered
    if (p.worksAt && p.worksAt === e.employer) return null;                   // probably works there already
    const share = (r, k, max) => { const x = r.factors.find((f) => f.key === k); return Math.round(x.points / x.max * max); };
    const fit = [why(d <= 10 ? 14 : d <= 20 ? 11 : d <= 30 ? 8 : 4, `${d} miles apart, in a straight line.`)];
    if (has(e, 'newgrad') && isNew(p, p.checked)) fit.push(why(6, 'The posting welcomes new graduates.', 'verified', e.url));
    if ((/pediatric/i.test(p.specialty || '') && e.setting === 'School') || (/ortho|sports|hand/i.test(p.specialty || '') && e.setting === 'Outpatient')) fit.push(why(5, `Their specialty, ${p.specialty.toLowerCase()}, suits this setting.`, 'inferred'));
    const u = Math.round(share(e.rate, 'urgency', 15) + share(p.rate, 'urgency', 15)), f = {
      urgency: [why(share(e.rate, 'urgency', 15), 'How urgent the job looks.', 'inferred'), why(u - share(e.rate, 'urgency', 15), 'Signs that the person is available.', 'inferred')], fit,
      value: [why(share(e.rate, 'value', 20), 'Value of this employer to Catalyst.', 'inferred')],
      evidence: [why(Math.round((share(e.rate, 'evidence', 15) + share(p.rate, 'evidence', 15)) / 2), 'Average for the job and the person.')],
      contact: [why(Math.round((share(e.rate, 'contact', 10) + share(p.rate, 'contact', 10)) / 2), 'Average for the job and the person.')] };
    return { ...total(f, LABELS), miles: d, e, p };
  }

  function next(e) {
    if (e.next) return e.next;
    const who = e.contact?.phone ? `Call ${e.contact.phone}` : e.contact?.email ? `Write to ${e.contact.email}` : 'Find the hiring manager';
    if (/resident/.test(e.caution || '')) return `${who}. Ask whether an agency worker may cover while they look for a local hire.`;
    if (has(e, 'overdue')) return `${who}. Ask whether the job is still open and who covers it now.`;
    if (e.type === 'Substitute list') return `${who}. Ask whether an agency may supply cover alongside the substitute list.`;
    if (e.type === 'Temporary') return `${who}. Offer cover for the dates on the posting.`;
    if (e.group) return `Ask Example Clinic Group’s recruiters who approves agency hires for the ${e.town.split(',')[0]} clinic.`;
    return `${who}. Ask whether they work with agencies for this role.`;
  }

  function run(data, extra = []) {
    use(data.professions); const openings = merge(data.employers), people = [...extra, ...data.candidates], ctx = { day: data.day, openings, people };
    openings.forEach((e) => { e.rate = employer(e, ctx); e.sure = confidence(e); e.next = next(e); });
    people.forEach((p) => { p.rate = person(p, ctx); });
    const by = (a, b) => b.rate.score - a.rate.score || (a.miles ?? 999) - (b.miles ?? 999) || a.id.localeCompare(b.id);
    const said = (p) => p.availability === 'unknown' ? 0 : 1;
    openings.sort(by); people.sort((a, b) => said(b) - said(a) || by(a, b));   // someone who said yes comes before any guess
    const matches = openings.flatMap((e) => people.map((p) => match(e, p)).filter(Boolean)).sort((a, b) => b.score - a.score || a.miles - b.miles);
    return { openings, people, matches, merged: data.employers.length - openings.length };
  }

  const same = (a, b) => a.toLowerCase().replace(/[^a-z]/g, '') === b.toLowerCase().replace(/[^a-z]/g, '');
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const csv = (rows) => '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  const api = { WEIGHTS, LABELS, ROLES, PLURAL, FIELD, LISTED, isNew, days, miles, merge, run, rolesOf, same, csv, has };
  if (typeof module !== 'undefined') module.exports = api; else root.Score = api;
})(this);
