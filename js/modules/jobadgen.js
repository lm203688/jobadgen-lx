/* JobAdGen business module: employer-side job ads + interview pack (BYOK).
   Flow: fill a short brief -> BYOK multi-platform job descriptions + interview pack
   (questions / scoring sheet / process timeline) -> edit locally -> export Markdown
   package + ICS interview reminders.
   v1 produces documents: it does not host jobs or integrate with any ATS.
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }.
   Limits are soft (localStorage, resettable by clearing storage). */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'jobadgen',
  title: 'Job ads',
  order: 70,
  async init(ctx) {
    const api = makeJobAdGen(ctx.config, ctx);
    ctx.jobadgen = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeJobAdGen(config, ctx) {
  const cfg = config || {};
  const adLimit = makeLimit({ prefix: cfg.limitPrefix || 'jobadgen_ad_', max: cfg.adMax || 1 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'jobadgen_ai_', max: 20 });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function nowIso() { return new Date().toISOString(); }
  function ts(v) { const n = Number(v); return isFinite(n) ? n : (Date.parse(String(v || '')) || 0); }

  async function list() {
    const rows = await ctx.db.getAll('ads');
    return rows.sort((a, b) => ts(b.updatedAt) - ts(a.updatedAt));
  }

  function normalizeVariants(raw) {
    const arr = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.variants) ? raw.variants : []);
    return arr.map((v) => ({
      platform: String(v.platform || 'Company page'),
      title: String(v.title || ''),
      body: String(v.body || '')
    }));
  }

  function normalizeInterview(raw) {
    const arr = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.interview) ? raw.interview : []);
    return arr.map((q) => ({
      question: String(q.question || ''),
      criteria: String(q.criteria || ''),
      rating: String(q.rating || '')
    }));
  }

  function normalizeTimeline(raw) {
    const arr = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.timeline) ? raw.timeline : []);
    return arr.map((t) => ({ stage: String(t.stage || ''), timing: String(t.timing || '') }));
  }

  async function createAd(rec, data) {
    const name = String(rec.name || '').trim();
    if (!name) return { ok: false, error: 'Enter a job title.' };
    if (Number(adLimit.remaining()) <= 0) {
      return { ok: false, error: 'Ad limit reached for this month (up to ' + adLimit.max + '). Pro removes the limit \u2014 coming soon.' };
    }
    const variants = normalizeVariants(data);
    const interview = normalizeInterview(data);
    const timeline = normalizeTimeline(data);
    const row = {
      name,
      company: String(rec.company || '').trim(),
      location: String(rec.location || '').trim(),
      salary: String(rec.salary || '').trim(),
      type: String(rec.type || '').trim(),
      brief: String(rec.brief || ''),
      variants,
      interview,
      timeline,
      variantCount: variants.length,
      interviewCount: interview.length,
      createdAt: nowIso(),
      updatedAt: nowIso()
    };
    const id = await ctx.db.add('ads', row);
    adLimit.recordUsage();
    return { ok: true, id };
  }

  async function saveAd(id, changes) {
    const cur = await ctx.db.get('ads', id);
    if (!cur) return { ok: false, error: 'Job ad not found.' };
    const c = Object.assign({}, changes || {});
    if (c.variants) c.variantCount = c.variants.length;
    if (c.interview) c.interviewCount = c.interview.length;
    const next = await ctx.db.update('ads', id, c);
    if (!next) return { ok: false, error: 'Job ad not found.' };
    return { ok: true };
  }

  async function removeAd(id) { return ctx.db.remove('ads', id); }

  async function generateAd(input, opts) {
    opts = opts || {};
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI limit reached for this month (up to ' + aiLimit.max + ' generations). Pro removes the limit \u2014 coming soon.' };
    }
    if (opts.mock) {
      aiLimit.recordUsage();
      return { ok: true, data: mockData() };
    }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const r = await ctx.gemini.extract(input, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const data = r.data || {};
    if (!normalizeVariants(data).length) return { ok: false, error: 'The job description had no variants. Check the brief and try again.' };
    aiLimit.recordUsage();
    return { ok: true, data };
  }

  function mockData() {
    return {
      variants: [
        { platform: 'LinkedIn', title: 'Marketing Lead', body: 'We are hiring a Marketing Lead to own our growth channel. You will plan campaigns, brief freelancers and report on ROI to the founders.' },
        { platform: 'Indeed', title: 'Marketing Lead', body: 'Marketing Lead \u2014 full-time, remote. Campaign planning, funnel analysis, and team coordination for a fast-growing product team.' },
        { platform: 'Company page', title: 'Marketing Lead', body: 'Join us as our first Marketing Lead and shape how the world hears about us.' }
      ],
      interview: [
        { question: 'Walk us through a campaign you planned end-to-end.', criteria: 'Shows ownership and measurable outcomes.', rating: 'Core' },
        { question: 'How do you decide channel mix on a small budget?', criteria: 'Prioritisation and honesty about trade-offs.', rating: 'Core' }
      ],
      timeline: [
        { stage: 'Screening call', timing: 'Week 1' },
        { stage: 'Case task', timing: 'Week 1' },
        { stage: 'Final round', timing: 'Week 2' }
      ]
    };
  }

  /* ---------- exports ---------- */

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildVariant(v) {
    return '### ' + (v.platform || 'Company page') + '\n\n' + (v.title ? '**Title:** ' + v.title + '\n\n' : '') + (v.body || '_Draft this variant._');
  }

  function buildMarkdown(d) {
    const lines = [];
    lines.push('# ' + (d.name || 'Job ad'));
    if (d.company) lines.push('**Company:** ' + d.company);
    if (d.location) lines.push('**Location:** ' + d.location);
    if (d.salary) lines.push('**Salary band:** ' + d.salary);
    if (d.type) lines.push('**Type:** ' + d.type);
    lines.push('');
    lines.push('## Job descriptions');
    const variants = d.variants || [];
    if (!variants.length) lines.push('_No variants yet._');
    for (const v of variants) { lines.push(buildVariant(v)); lines.push(''); }
    lines.push('## Interview pack');
    const interview = d.interview || [];
    if (!interview.length) lines.push('_No questions yet._');
    for (const q of interview) {
      lines.push('- **' + (q.question || 'Question') + '**' + (q.rating ? '  \u00b7 ' + q.rating : ''));
      if (q.criteria) lines.push('  - Scoring criteria: ' + q.criteria);
    }
    lines.push('');
    lines.push('## Process timeline');
    const timeline = d.timeline || [];
    if (!timeline.length) lines.push('_No stages yet._');
    for (const t of timeline) lines.push('- ' + (t.stage || 'Stage') + (t.timing ? ' \u2014 ' + t.timing : ''));
    return lines.join('\n');
  }

  async function exportMarkdown() {
    const rows = await list();
    if (!rows.length) return 0;
    const doc = rows.reduce((acc, r) => acc + (acc ? '\n\n---\n\n' : '') + buildMarkdown(r), '');
    download('jobadgen-package.md', doc, 'text/markdown');
    return rows.length;
  }

  async function exportIcs(days) {
    const rows = await list();
    if (!rows.length) return 0;
    let body = '';
    for (const r of rows) {
      let when = null;
      const timeline = r.timeline || [];
      const stage = timeline.find((t) => t.stage && t.timing);
      if (stage && stage.timing) {
        const d = new Date(stage.timing + 'T09:00:00Z');
        if (!isNaN(d.getTime())) when = d;
      }
      if (!when) when = new Date(Date.now() + (Number(days) || 14) * 86400000);
      const stamp = when.toISOString().slice(0, 10).replace(/-/g, '') + 'T090000Z';
      body += 'BEGIN:VEVENT\nSUMMARY:Interview \u2014 ' + String(r.name || '').replace(/[,;]/g, ' ') +
        (r.company ? ' at ' + String(r.company).replace(/[,;]/g, ' ') : '') +
        '\nDTSTART:' + stamp + '\nDURATION:PT30M\nEND:VEVENT\n';
    }
    download('jobadgen-interviews.ics',
      'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//LxStudio//JobAdGen//EN\nCALSCALE:GREGORIAN\n' + body + 'END:VCALENDAR',
      'text/calendar');
    return rows.length;
  }

  /* ---------- UI ---------- */

  function renderLimits(el) {
    const node = el.querySelector('[data-x="limits"]');
    if (node) node.textContent = 'Free limits this month \u2014 ads: ' + adLimit.remaining() + '/' + adLimit.max +
      ' \u00b7 AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
  }

  async function renderList(el) {
    const rows = await list();
    const box = el.querySelector('[data-x="list"]');
    if (!rows.length) {
      box.innerHTML = '<p class="empty">No job ads yet. Fill a brief above and generate the package.</p>';
      return;
    }
    box.innerHTML = rows.map((r) => {
      const variants = r.variants || [];
      const interview = r.interview || [];
      return '<div class="add-form" data-ad="' + r.id + '">' +
        '<div class="row between"><h3>' + esc(r.name) + (r.company ? ' <span class="muted small">/ ' + esc(r.company) + '</span>' : '') + '</h3>' +
        '<span class="muted small">' + variants.length + ' variants \u00b7 ' + interview.length + ' questions</span></div>' +
        '<div class="sections" data-vars="' + r.id + '">' +
        variants.map((v, i) => '<label><span>' + esc(v.platform || 'Variant') + '</span><textarea data-vi="' + i + '" rows="4">' + esc(v.body) + '</textarea></label>').join('') +
        '</div>' +
        '<div class="row"><button class="ghost" data-save="' + r.id + '">Save</button>' +
        '<button class="ghost" data-ics="' + r.id + '">ICS reminders</button>' +
        '<button class="ghost" data-del="' + r.id + '">Delete</button></div>' +
        '<p class="muted small">Interview: ' + (interview.length ? interview.map((q) => '<span class="chip">' + esc(q.question) + '</span>').join(' ') : '<span class="muted">none</span>') + '</p>' +
        '</div>';
    }).join('');

    box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this job ad?')) return;
      await removeAd(Number(b.dataset.del));
      renderList(el);
    }));
    box.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', async () => {
      const id = Number(b.dataset.save);
      const card = b.closest('[data-ad]');
      const variants = [];
      card.querySelectorAll('textarea[data-vi]').forEach((t) => variants.push({ platform: '', body: t.value }));
      const names = Array.from(card.querySelectorAll('label > span')).map((s) => s.textContent);
      variants.forEach((v, i) => { v.platform = names[i] || 'Variant'; });
      const res = await saveAd(id, { variants });
      const status = el.querySelector('[data-x="status"]');
      if (status) status.textContent = res.ok ? 'Job ad saved.' : res.error;
      renderList(el);
    }));
    box.querySelectorAll('[data-ics]').forEach((b) => b.addEventListener('click', async () => {
      const status = el.querySelector('[data-x="status"]');
      const days = prompt('Days until the first interview?', '7');
      if (days === null) return;
      const n = await exportIcs(days);
      if (status) status.textContent = n ? ('ICS reminders exported for ' + n + ' job ad' + (n === 1 ? '' : 's') + '.') : 'No ads to remind for.';
    }));
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Job ads</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($16) \u2014 coming soon</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>New job ad</h3>' +
        '<div class="grid2">' +
          '<label><span>Job title</span><input data-x="name" placeholder="Marketing Lead" /></label>' +
          '<label><span>Company</span><input data-x="company" placeholder="Acme Inc." /></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Location</span><input data-x="location" placeholder="Remote / Austin, TX" /></label>' +
          '<label><span>Salary band</span><input data-x="salary" placeholder="$80,000\u2013$95,000" /></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Employment type</span><select data-x="type"><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option></select></label>' +
          '<label class="inline"><input data-x="mock" type="checkbox" /> Use mock (offline test)</label>' +
        '</div>' +
        '<label><span>Brief (responsibilities, requirements, company highlights)</span><textarea data-x="brief" rows="5" placeholder="Paste or write the role brief here\u2026"></textarea></label>' +
        '<div class="row"><button class="primary" data-x="generate">Generate package</button>' +
        '<button class="ghost" data-x="export">Export package (Markdown)</button></div>' +
        '<p class="muted small" data-x="status"></p>' +
      '</div>' +
      '<div class="panel narrow"><h3>Job ads</h3><div data-x="list"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());

    q('generate').addEventListener('click', async () => {
      const brief = String(q('brief').value || '').trim();
      const name = String(q('name').value || '').trim();
      const status = q('status');
      if (!name) { status.textContent = 'Enter a job title first.'; return; }
      if (!brief) { status.textContent = 'Enter the role brief first.'; return; }
      const input = 'Job: ' + name + '\nCompany: ' + (q('company').value || '') + '\nLocation: ' + (q('location').value || '') +
        '\nSalary: ' + (q('salary').value || '') + '\nType: ' + (q('type').value || '') + '\n\nBrief:\n' + brief;
      const gen = await generateAd(input, { mock: !!q('mock').checked });
      if (!gen.ok) { status.textContent = gen.error; return; }
      const variants = normalizeVariants(gen.data);
      const interview = normalizeInterview(gen.data);
      const timeline = normalizeTimeline(gen.data);
      const res = await createAd({ name, company: q('company').value, location: q('location').value, salary: q('salary').value, type: q('type').value, brief }, { variants, interview, timeline });
      if (!res.ok) { status.textContent = res.error; return; }
      q('name').value = ''; q('company').value = ''; q('location').value = ''; q('salary').value = ''; q('brief').value = '';
      status.textContent = 'Job ad created with ' + variants.length + ' variants and ' + interview.length + ' questions.';
      renderLimits(el);
      renderList(el);
    });

    q('export').addEventListener('click', async () => {
      const n = await exportMarkdown();
      q('status').textContent = n ? ('Exported ' + n + ' job ad' + (n === 1 ? '' : 's') + ' as one Markdown package.') : 'No job ads to export.';
    });

    renderLimits(el);
    renderList(el);
  }

  return { list, createAd, saveAd, removeAd, generateAd, normalizeVariants, normalizeInterview, normalizeTimeline, buildMarkdown, exportMarkdown, exportIcs, render };
}
