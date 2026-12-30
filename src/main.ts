import { emergencyMobileField } from './shared/bcp';
import QRCode from 'qrcode';
import './shared/fonts';
import './shared/styles.css';
import './app.css';
import { sb, whoami, errText, type Whoami } from './shared/supabase';
import { requireSession, ensureMfa, signOut, notice } from './shared/auth';
import { h, mount, toast, fmtDate, fmtDateTime } from './shared/ui';
import { t, lang } from './shared/i18n';
import { shell, card, field, sheet } from './shared/shell';
import { navGroups } from './shared/nav';
import { pointsView } from './shared/points';
import { tx, type TKey } from './text';
import { itApp, handoversCard, learnApp, openCourse, leaveLearning } from './self/self';
import { loadMine, mineView, reqView, newReqSheet, type Req } from './self/pr';

type Emp = {
  id: string; employee_no: string | null; full_name: string; full_name_th: string | null; nickname: string | null; email: string; phone: string | null;
  unit_id: string | null; position: string | null; supervisor_id: string | null; status: string; joined_on: string | null;
  employment_type: string | null; probation_end: string | null; contract_end: string | null; site_id: string | null;
};
type Bal = { leave_type: string; name: string; name_th: string | null; allowance: number; used: number; pending: number; remaining: number };
type LType = { code: string; name: string; name_th: string | null; active: boolean };
type LReq = { id: string; employee_id: string; employee_name: string; leave_type: string; start_date: string; end_date: string; part: string;
  days: number; reason: string | null; status: string; decision_note: string | null; created_at: string };
type CReq = { id: string; field: string; old_value: string | null; new_value: string; status: string; created_at: string; note: string | null };
type Punch = { id: string; kind: 'in' | 'out'; site_name: string | null; device_time: string; offline: boolean; voided: boolean; note: string | null };
type Phone = { device_key: string; label: string | null; activated_at: string };
type SItem = { id: string; code: string; name: string; name_th: string | null; variant: string | null; unit: string };
type SReq = { id: string; ref: string; status: string; site_code: string; created_at: string; reason: string | null; note: string | null;
  lines: { name: string; name_th: string | null; variant: string | null; qty: number; issued_qty: number }[] };
type Site = { id: string; code: string; name: string };
type Task = { id: string; title: string; title_th: string | null; owner: string; due_on: string | null; done_at: string | null };

const TABS = ['dashboard', 'work', 'details', 'myassets', 'docs', 'points', 'leave', 'attendance', 'supplies', 'mytraining', 'itaccess', 'visitors', 'purchase', 'incident', 'phone'] as const;
const SIDE: readonly string[] = ['dashboard', 'work'];
type Tab = typeof TABS[number];

const root = document.getElementById('app')!;
let me: Whoami;
let emp: Emp;
/** The page in the address: Self/Team in the menu opens the overview, shown as #self (old #dashboard links still work). */
const hashKey = () => { const k = location.hash.slice(1); return k === 'self' ? 'dashboard' : k; };
let tab: Tab = (TABS as readonly string[]).includes(hashKey()) ? hashKey() as Tab : 'dashboard';
let bal: Bal[] = [], types: LType[] = [], myLeave: LReq[] = [], teamLeave: LReq[] = [], creqs: CReq[] = [], tasks: Task[] = [];
let sitems: SItem[] = [], sreqs: SReq[] = [], allSites: Site[] = [];
let held = 0, toAccept = 0, supName = '', unitName = '', siteName = '';

const opt = (v: string, label: string, sel = false) => h('option', { value: v, selected: sel || undefined }, label);
const d = (iso: string | null) => (iso ? fmtDate(iso, lang) : '');
const typeName = (code: string) => { const x = types.find((y) => y.code === code) ?? bal.find((y) => y.leave_type === code);
  return x ? (lang === 'th' && x.name_th ? x.name_th : x.name) : code; };
const pill = (s: string) => h('span', { class: `pill ${s === 'approved' ? 'grn' : s === 'pending' ? 'amb' : s === 'rejected' ? 'red' : ''}` }, tx(s as TKey) ?? s);
// Tabs that belong to a licensed app (Admin > App licences); the rest are workplace core.
const TAB_LICENCE: Partial<Record<Tab, string>> = { details: 'hr', leave: 'hr', attendance: 'hr', supplies: 'facility', visitors: 'facility',
  myassets: 'assets', mytraining: 'training', itaccess: 'it', purchase: 'procurement', docs: 'documents', points: 'hr' };
const tabOk = (k: Tab) => (k !== 'incident' || !me.apps || me.apps.length > 0) && (k !== 'phone' || me.field_on !== false)
  && (!TAB_LICENCE[k] || !me.apps || me.apps.includes(TAB_LICENCE[k]!));
const goTab = (k: Tab) => { tab = k; learning = false; leaveLearning(); prOpen = null; history.replaceState(null, '', '#' + k); window.scrollTo(0, 0); render(); };
// Self Apps from the portal's Home open this page with a hash; follow later hash changes too.
window.addEventListener('hashchange', () => { const k = hashKey(); if ((TABS as readonly string[]).includes(k) && k !== tab) goTab(k as Tab); });
const kpi = (v: number | string, l: string, tone = '', go?: () => void) =>
  h(go ? 'button' : 'div', { class: `kpi ${tone}`, onclick: go }, h('div', { class: 'v' }, v), h('div', { class: 'l' }, l));

async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(fn, args);
  if (error) { toast(errText(error), 'err'); throw error; }
  return data as T;
}

async function start() {
  await requireSession(root);
  try { me = await whoami(); } catch (e) { notice(root, tx('title'), errText(e)); return; }
  if (!me.employee) { notice(root, tx('title'), t('notLinked'), h('button', { class: 'go', onclick: signOut }, t('signOut'))); return; }
  await loadAll();
  render();
}

async function loadAll() {
  const id = me.employee!.id;
  const [e, b, lt, lr, cr, tk, a, ho] = await Promise.all([
    sb.from('employees').select('*').eq('id', id).single(),
    sb.rpc('leave_balance', { p_employee: null, p_year: null }),
    sb.from('leave_types').select('code, name, name_th, active').eq('active', true).order('code'),
    sb.from('leave_requests').select('*').order('created_at', { ascending: false }).limit(200),
    sb.from('change_requests').select('*').eq('employee_id', id).order('created_at', { ascending: false }).limit(50),
    sb.from('lifecycle_tasks').select('id, title, title_th, owner, due_on, done_at').eq('employee_id', id).eq('owner', 'employee').order('sort'),
    sb.from('assets').select('id', { count: 'exact', head: true }).eq('assigned_to', id),
    sb.from('asset_handovers').select('id', { count: 'exact', head: true }).eq('to_id', id).eq('status', 'pending'),
  ]);
  emp = e.data as Emp;
  bal = (b.data ?? []) as Bal[]; types = (lt.data ?? []) as LType[];
  const all = (lr.data ?? []) as LReq[];
  myLeave = all.filter((r) => r.employee_id === id);
  teamLeave = all.filter((r) => r.employee_id !== id && r.status === 'pending');
  creqs = (cr.data ?? []) as CReq[]; tasks = (tk.data ?? []) as Task[];
  held = a.count ?? 0; toAccept = ho.count ?? 0;
  const [sup, un, st] = await Promise.all([
    emp.supervisor_id ? sb.rpc('my_supervisor') : Promise.resolve({ data: null }),
    emp.unit_id ? sb.from('units').select('name').eq('id', emp.unit_id).maybeSingle() : Promise.resolve({ data: null }),
    emp.site_id ? sb.from('sites').select('name').eq('id', emp.site_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const [si, sr, ss] = await Promise.all([
    sb.from('stock_items').select('id, code, name, name_th, variant, unit').eq('active', true).eq('can_request', true).order('category').order('name').order('variant'),
    sb.from('stock_requests').select('id, ref, status, site_code, created_at, reason, note, lines').eq('employee_id', id).order('created_at', { ascending: false }).limit(50),
    sb.from('sites').select('id, code, name').order('code'),
  ]);
  sitems = (si.data ?? []) as SItem[]; sreqs = (sr.data ?? []) as SReq[]; allSites = (ss.data ?? []) as Site[];
  const lc = await sb.from('trn_licences').select('id, name, name_th, issuer, expires_on, live_status').eq('employee_id', id).in('status', ['to_check', 'verified', 'rejected']).order('expires_on');
  myLics = (lc.data ?? []) as MyLic[];
  const tr = await sb.from('trn_assignments').select('id, course_id, course_code, course_title, course_title_th, due_on').eq('employee_id', id).eq('status', 'assigned').order('due_on');
  myTrn = (tr.data ?? []) as MyTrn[];
  const ra = await sb.from('trn_resources').select('id, title, title_th, ack_due_on').eq('needs_my_ack', true).order('ack_due_on');
  myAcks = (ra.data ?? []) as MyAck[];
  const [ic, vi] = await Promise.all([
    sb.from('incidents').select('id, ref, title, category, severity, status, occurred_at, site_name').eq('reported_by', id).order('occurred_at', { ascending: false }).limit(50),
    sb.from('visitors').select('id, ref, full_name, company, purpose, expected_on, status, site_name, checked_in_at, checked_out_at').or(`host_id.eq.${id},created_by.eq.${id}`).order('expected_on', { ascending: false }).limit(100),
  ]);
  myIncs = (ic.data ?? []) as MyInc[]; myVis = (vi.data ?? []) as MyVis[];
  const sp = await sb.from('trn_session_people').select('session_id, checked_in_at').eq('employee_id', id).limit(50);
  const sids = ((sp.data ?? []) as { session_id: string; checked_in_at: string | null }[]);
  const tss = sids.length ? await sb.from('trn_sessions').select('id, course_title, course_title_th, starts_at, ends_at, place, mode, meeting_link, status').in('id', sids.map((x) => x.session_id)) : { data: [] };
  mySes = ((tss.data ?? []) as MySes[]).map((x) => ({ ...x, checked_in_at: sids.find((y) => y.session_id === x.id)?.checked_in_at ?? null }));
  supName = (sup.data as string | null) ?? '';
  unitName = (un.data as { name?: string } | null)?.name ?? ''; siteName = (st.data as { name?: string } | null)?.name ?? '';
}
async function refresh() { await loadAll(); render(); }

type MyLic = { id: string; name: string; name_th: string | null; issuer: string | null; expires_on: string | null; live_status: string };
let myLics: MyLic[] = [];
type MyTrn = { id: string; course_id: string; course_code: string; course_title: string; course_title_th: string | null; due_on: string };
let myTrn: MyTrn[] = [];
type MyAck = { id: string; title: string; title_th: string | null; ack_due_on: string };
let myAcks: MyAck[] = [];
type MySes = { id: string; course_title: string; course_title_th: string | null; starts_at: string; ends_at: string; place: string | null; mode: string; meeting_link: string | null; status: string; checked_in_at?: string | null };
let mySes: MySes[] = [];
const sesOpenNow = (s: MySes) => s.status === 'planned' && Date.parse(s.starts_at) - 30 * 60e3 <= Date.now() && Date.parse(s.ends_at) >= Date.now();
function sesCard() {
  const up = mySes.filter((s) => s.status === 'planned' && Date.parse(s.ends_at) >= Date.now()).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  if (!up.length) return null;
  return card(tx('sesTitle'), h('ul', { class: 'list' }, up.map((s) => h('li', null,
    h('div', { class: 'grow' }, h('div', null, lang === 'th' && s.course_title_th ? s.course_title_th : s.course_title),
      h('div', { class: 'xs mut' }, [fmtDateTime(s.starts_at, lang), s.mode === 'onsite' ? s.place : tx('sesOnline')].filter(Boolean).join(' · '))),
    sesOpenNow(s) && s.mode !== 'onsite' && s.meeting_link && /^https:\/\//i.test(s.meeting_link) ? h('a', { class: 'btn sm', href: s.meeting_link, target: '_blank', rel: 'noopener noreferrer' }, tx('sesJoin')) : null,
    sesOpenNow(s) && !s.checked_in_at ? h('button', { class: 'btn sm p', onclick: () => pinIn(s) }, tx('sesCheckIn')) : null,
    s.checked_in_at ? h('span', { class: 'pill grn' }, tx('sesIn')) : null))), { flush: true });
}
function pinIn(s: MySes) {
  const pin = h('input', { inputmode: 'numeric', maxlength: 6, required: true, placeholder: '000000' }) as HTMLInputElement;
  const { close } = sheet(tx('sesCheckIn'), [h('div', { class: 'mut sm' }, tx('sesPinHelp')), pin], [h('button', { type: 'submit', class: 'btn p' }, tx('sesCheckIn'))], async () => {
    const { data, error } = await sb.rpc('trn_check_in_pin', { p_session: s.id, p_pin: pin.value });
    if (error) { toast(errText(error), 'err'); return; }
    if (!(data as { ok: boolean }).ok) { toast(tx('sesPinWrong'), 'err'); return; }
    close(); toast(tx('sesIn')); await refresh();
  });
}
function trnCard() {
  return card(tx('trnTitle'), myTrn.length ? h('ul', { class: 'list' }, myTrn.map((x) => h('li', null,
    h('div', { class: 'grow' }, h('div', null, lang === 'th' && x.course_title_th ? x.course_title_th : x.course_title), h('div', { class: 'xs mut' }, `${x.course_code} · ${tx('trnDue')} ${d(x.due_on)}`)),
    h('button', { class: 'btn sm', onclick: () => openLearning(x.course_id) }, tx('trnOpen'))))) : h('div', { class: 'empty' }, tx('trnNone')),
    { flush: true });
}
/** The Self-learning Center, and anything I am asked to confirm I have read. */
function centerCard() {
  return card(tx('lcTitle'), [h('p', { class: 'sm mut' }, tx('lcHelp')),
    myAcks.length ? h('ul', { class: 'list' }, myAcks.map((a) => h('li', null,
      h('div', { class: 'grow' }, h('div', null, lang === 'th' && a.title_th ? a.title_th : a.title), h('div', { class: 'xs mut' }, `${tx('lcConfirmBy')} ${d(a.ack_due_on)}`)),
      h('button', { class: 'btn sm', onclick: () => openLearning(null) }, tx('lcRead'))))) : null] as Node[],
    { flush: !!myAcks.length, acts: [h('button', { class: 'btn sm p', onclick: () => openLearning(null) }, tx('lcOpen'))] });
}
/** Licences and certificates on my profile. The Training platform keeps them; I add mine there. */
function licCard() {
  return card(tx('licTitle'), myLics.length ? h('ul', { class: 'list' }, myLics.map((l) => h('li', null,
    h('div', { class: 'grow' }, h('div', null, lang === 'th' && l.name_th ? l.name_th : l.name),
      h('div', { class: 'xs mut' }, [l.issuer, l.expires_on ? `${tx('licExp')} ${d(l.expires_on)}` : tx('licNoExp')].filter(Boolean).join(' · '))),
    h('span', { class: `pill ${l.live_status === 'valid' ? 'grn' : ['expired', 'rejected'].includes(l.live_status) ? 'red' : 'amb'}` }, tx(('ls_' + l.live_status) as TKey))))) : h('div', { class: 'empty' }, tx('licNone')),
    { flush: true, acts: tabOk('mytraining') ? [h('button', { class: 'btn sm', onclick: () => addLicence() }, '+ ' + tx('licAddMine'))] : [] });
}

const openSteps = () => tasks.filter((x) => !x.done_at);

function render() {
  if (!tabOk(tab)) tab = 'dashboard';
  const waiting = teamLeave.length + toAccept + openSteps().length;
  const acts: Node[] = [];
  if (tab === 'mytraining' && !learning) acts.push(h('button', { class: 'btn p', onclick: () => addLicence() }, '+ ' + tx('licAddMine')));
  if (tab === 'incident') acts.push(h('button', { class: 'btn p', onclick: () => reportIncident() }, '+ ' + t('reportIncident')));
  if (tab === 'visitors') acts.push(h('button', { class: 'btn p', disabled: !allSites.length, onclick: () => editVisitor() }, '+ ' + tx('visNew')));
  if (tab === 'supplies') acts.push(h('button', { class: 'btn p', disabled: !sitems.length, onclick: () => requestSupplies() }, '+ ' + t('sNew')));
  if ((tab === 'leave' || tab === 'dashboard') && tabOk('leave')) acts.push(h('button', { class: 'btn p', onclick: () => requestLeave() }, '+ ' + tx('request')));
  const view = shell({
    root, active: tab === 'work' ? 'work' : 'self',
    brand: tx('title'), groups: navGroups(me, '../', { self: { href: undefined, onclick: () => goTab('dashboard') },
      work: { href: undefined, onclick: () => goTab('work'), count: waiting || undefined } }),
    title: tx(tab), crumb: tx('title'), user: me.employee?.email ?? '', acts, onLang: render, tab,
    tabs: TABS.filter((k) => !SIDE.includes(k) && tabOk(k)).map((k) => ({ key: k, label: tx(k), onclick: () => goTab(k) })),
  });
  mount(view, tab === 'dashboard' ? dashboardView() : tab === 'work' ? workView() : tab === 'details' ? detailsView()
    : tab === 'leave' ? leaveView() : tab === 'attendance' ? attendanceView() : tab === 'supplies' ? suppliesView() : tab === 'visitors' ? visitorsView() : tab === 'incident' ? incidentView()
    : tab === 'myassets' ? later(assetsView()) : tab === 'mytraining' ? later(trainingView()) : tab === 'itaccess' ? later(itApp(me, render))
    : tab === 'purchase' ? later(purchaseView()) : tab === 'docs' ? later(docsView()) : tab === 'points' ? later(pointsView(render)) : phoneView());
}

// ---------- dashboard ----------
function balGrid() {
  return bal.length ? h('div', { class: 'balgrid' }, bal.map((b) => h('div', { class: 'bal' },
    h('div', { class: 'v' }, b.remaining), h('div', { class: 'l' }, `${lang === 'th' && b.name_th ? b.name_th : b.name} · ${tx('allowance')} ${b.allowance}`),
    h('div', { class: 's' }, `${b.used} ${tx('used')}${b.pending ? ` · ${b.pending} ${tx('waiting')}` : ''}`)))) : h('div', { class: 'empty' }, tx('nothing'));
}

function dashboardView() {
  const waitMine = myLeave.filter((r) => r.status === 'pending').length;
  return [
    h('div', { class: 'kpis' },
      kpi(waitMine, tx('history') + ' · ' + tx('waiting'), waitMine ? 'amb' : '', () => goTab('leave')),
      kpi(held, tx('assetsHeld'), '', tabOk('myassets') ? () => goTab('myassets') : undefined),
      kpi(toAccept, tx('toAccept'), toAccept ? 'amb' : '', tabOk('myassets') ? () => goTab('myassets') : undefined),
      teamLeave.length ? kpi(teamLeave.length, tx('teamLeave'), 'amb', () => goTab('work')) : null,
      openSteps().length ? kpi(openSteps().length, tx('steps'), 'amb', () => goTab('work')) : null),
    card(tx('balance'), balGrid(), { acts: [h('button', { class: 'btn sm', onclick: () => goTab('leave') }, tx('leave'))] }),
    me.access.field && me.field_on !== false ? card(tx('phone'), h('div', { class: 'mut sm' }, tx('phoneHelp')), { acts: [h('button', { class: 'btn sm', onclick: () => goTab('phone') }, tx('getCode'))] }) : null,
  ];
}

// ---------- my work ----------
function workView() {
  const steps = openSteps();
  if (!teamLeave.length && !toAccept && !steps.length) return h('div', { class: 'empty' }, tx('allClear'));
  return [
    toAccept ? h('div', { class: 'banner warn row' }, h('span', { class: 'grow' }, `${tx('toAccept')} (${toAccept})`), tabOk('myassets') ? h('button', { class: 'btn sm', onclick: () => goTab('myassets') }, tx('openAssets')) : null) : null,
    teamLeave.length ? card(`${tx('teamLeave')} (${teamLeave.length})`, h('ul', { class: 'list' }, teamLeave.map((r) => h('li', null,
      h('div', { class: 'grow' }, h('div', null, h('b', null, r.employee_name), ` · ${typeName(r.leave_type)} · ${r.days} ${tx('days')}`),
        h('div', { class: 'xs mut' }, [`${d(r.start_date)}${r.end_date !== r.start_date ? ' – ' + d(r.end_date) : ''}`, r.reason].filter(Boolean).join(' · '))),
      h('button', { class: 'btn sm', onclick: () => decide(r, 'rejected') }, tx('reject')),
      h('button', { class: 'btn sm p', onclick: () => decide(r, 'approved') }, tx('approve'))))), { flush: true }) : null,
    steps.length ? card(tx('steps'), h('div', null, steps.map((x) => h('div', { class: 'task' },
      h('div', { class: 'tt2' }, lang === 'th' && x.title_th ? x.title_th : x.title, x.due_on ? h('div', { class: 'xs mut' }, `${tx('due')} ${d(x.due_on)}`) : null))))) : null,
  ];
}

function decide(r: LReq, decision: 'approved' | 'rejected') {
  const note = h('textarea', { rows: 2 });
  const { close } = sheet(`${tx(decision === 'approved' ? 'approve' : 'reject')} · ${r.employee_name}`, [h('div', { class: 'mut sm' }, tx('mfa')), field(tx('note'), note, { full: true })],
    [h('button', { type: 'submit', class: 'btn p' }, tx(decision === 'approved' ? 'approve' : 'reject'))], async () => {
      if (!(await ensureMfa(root, render))) return;
      try { await rpc('decide_leave', { p_id: r.id, p_decision: decision, p_note: note.value.trim() || null }); close(); toast(tx('saved')); await refresh(); } catch { /* shown */ }
    });
}

// ---------- my details ----------
function detailsView() {
  const pend = new Map(creqs.filter((r) => r.status === 'pending').map((r) => [r.field, r]));
  const row = (l: string, v: unknown, f?: string) => h('div', { class: 'fl' }, h('label', null, l),
    h('div', { class: 'row' }, h('span', { class: 'grow' }, v ? String(v) : '—'),
      f && pend.has(f) ? h('span', { class: 'pill amb' }, `${tx('pendingHr')}: ${pend.get(f)!.new_value || '—'}`) : null,
      f ? h('button', { class: 'btn sm ghost', onclick: () => askChange(f, v ? String(v) : '') }, tx('change')) : null));
  return [
    card(tx('details'), [
      h('div', { class: 'fg' },
        row(tx('name'), emp.full_name, 'full_name'), row(tx('nameTh'), emp.full_name_th, 'full_name_th'), row(tx('nickname'), emp.nickname, 'nickname'),
        row(tx('phoneNo'), emp.phone, 'phone'), emergencyMobileField(), row(tx('email'), emp.email), row(tx('empNo'), emp.employee_no), row(tx('unit'), unitName),
        row(tx('position'), emp.position), row(tx('supervisor'), supName), row(tx('site'), siteName), row(tx('joined'), d(emp.joined_on)),
        row(tx('empType'), emp.employment_type ? tx(emp.employment_type as TKey) : ''),
        emp.probation_end ? row(tx('probationEnd'), d(emp.probation_end)) : null, emp.contract_end ? row(tx('contractEnd'), d(emp.contract_end)) : null,
        h('div', { class: 'fl full' }, h('label', null, t('access')),
          h('div', { class: 'row' }, Object.entries(me.access).map(([k, r]) => h('span', { class: 'pill acc' }, `${k} · ${r}`))))),
      h('div', { class: 'mut sm' }, tx('changeHelp')),
    ]),
    tabOk('mytraining') ? licCard() : null,
    creqs.length ? card(tx('yourRequests'), h('ul', { class: 'list' }, creqs.map((r) => h('li', null,
      h('div', { class: 'grow' }, h('div', null, `${tx(('f_' + r.field) as TKey)}: ${r.new_value || '—'}`), h('div', { class: 'xs mut' }, [fmtDateTime(r.created_at, lang), r.note].filter(Boolean).join(' · '))),
      pill(r.status)))), { flush: true }) : null,
  ];
}

function askChange(f: string, cur: string) {
  const inp = h('input', { value: cur, type: f === 'phone' ? 'tel' : 'text', required: f !== 'nickname' });
  const { close } = sheet(`${tx('askChange')} · ${tx(('f_' + f) as TKey)}`, [field(tx('newValue'), inp, { full: true })],
    [h('button', { type: 'submit', class: 'btn p' }, tx('save'))], async () => {
      try { await rpc('request_change', { p_field: f, p_value: inp.value }); close(); toast(tx('changeSent')); await refresh(); } catch { /* shown */ }
    });
  inp.focus();
}

// ---------- leave ----------
function leaveView() {
  return [
    card(tx('balance'), balGrid()),
    card(tx('history'), myLeave.length ? h('ul', { class: 'list' }, myLeave.map((r) => h('li', null,
      h('div', { class: 'grow' }, h('div', null, `${typeName(r.leave_type)} · ${r.days} ${tx('days')}`),
        h('div', { class: 'xs mut' }, [`${d(r.start_date)}${r.end_date !== r.start_date ? ' – ' + d(r.end_date) : ''}`, r.part !== 'full' ? tx(r.part as TKey) : null, r.reason, r.decision_note].filter(Boolean).join(' · '))),
      pill(r.status),
      r.status === 'pending' ? h('button', { class: 'btn sm ghost', onclick: async () => { try { await rpc('cancel_leave', { p_id: r.id }); toast(tx('saved')); await refresh(); } catch { /* shown */ } } }, tx('cancelReq')) : null))) : h('div', { class: 'empty' }, tx('nothing')), { flush: true }),
  ];
}

function requestLeave() {
  const today = new Date().toISOString().slice(0, 10);
  const type = h('select', { required: true }, types.map((x, i) => opt(x.code, lang === 'th' && x.name_th ? x.name_th : x.name, i === 0)));
  const from = h('input', { type: 'date', required: true, value: today }), to = h('input', { type: 'date', required: true, value: today });
  const part = h('select', null, opt('full', tx('full'), true), opt('am', tx('am')), opt('pm', tx('pm')));
  const reason = h('textarea', { rows: 2 });
  from.addEventListener('change', () => { if (to.value < from.value) to.value = from.value; });
  part.addEventListener('change', () => { if (part.value !== 'full') to.value = from.value; });
  const { close } = sheet(tx('request'), [h('div', { class: 'fg' }, field(tx('type'), type), field(tx('part'), part), field(tx('from'), from), field(tx('to'), to)),
    field(tx('reason'), reason, { full: true })], [h('button', { type: 'submit', class: 'btn p' }, tx('request'))], async () => {
    try {
      await rpc('request_leave', { p_id: crypto.randomUUID(), p_type: type.value, p_start: from.value, p_end: part.value === 'full' ? to.value : from.value,
        p_part: part.value, p_reason: reason.value.trim() || null, p_client_created_at: new Date().toISOString() });
      close(); toast(tx('sent')); tab = 'leave'; await refresh();
    } catch { /* shown */ }
  });
}

// ---------- supplies ----------
const iname = (i: { name: string; name_th: string | null; variant: string | null }) => `${lang === 'th' && i.name_th ? i.name_th : i.name}${i.variant ? ' · ' + i.variant : ''}`;
const sPill = (s: string) => h('span', { class: `pill ${s === 'pending' ? 'amb' : s === 'issued' ? 'grn' : s === 'rejected' ? 'red' : ''}` },
  s === 'pending' ? tx('waiting') : t(s === 'issued' ? 'sIssued' : s === 'rejected' ? 'sRejected' : 'sCancelled'));
function suppliesView() {
  return [
    sitems.length ? null : h('div', { class: 'banner info' }, t('sNoItems')),
    card(t('sMine'), sreqs.length ? h('ul', { class: 'list' }, sreqs.map((r) => h('li', null,
      h('div', { class: 'grow' }, h('div', null, r.lines.map((l) => `${iname(l)} × ${r.status === 'issued' ? l.issued_qty : l.qty}`).join(', ')),
        h('div', { class: 'xs mut' }, [r.ref, r.site_code, fmtDateTime(r.created_at, lang), r.note, r.reason].filter(Boolean).join(' · '))),
      sPill(r.status),
      r.status === 'pending' ? h('button', { class: 'btn sm ghost', onclick: async () => { try { await rpc('stock_request_cancel', { p_id: r.id }); toast(tx('saved')); await refresh(); } catch { /* shown */ } } }, tx('cancelReq')) : null))) : h('div', { class: 'empty' }, t('sNone')), { flush: true }),
  ];
}
function requestSupplies() {
  const site = h('select', { required: true }, allSites.map((x) => opt(x.id, `${x.code} · ${x.name}`, x.id === emp.site_id)));
  const note = h('input', { placeholder: t('sNoteHint') });
  const linesBox = h('div', { class: 'slines' });
  const addLine = () => linesBox.appendChild(h('div', { class: 'row sline' },
    h('select', { class: 'grow' }, sitems.map((i) => opt(i.id, iname(i)))), h('input', { type: 'number', min: 1, max: 500, value: 1, class: 'qtyin' })));
  addLine();
  const { close } = sheet(t('sNew'), [field(t('sCollect'), site), h('div', { class: 'dsec' }, t('sItems')), linesBox,
    h('button', { type: 'button', class: 'btn sm', onclick: addLine }, '+ ' + t('sAddItem')), field(t('note'), note, { full: true })],
  [h('button', { type: 'submit', class: 'btn p' }, t('send'))], async () => {
    const lines = Array.from(linesBox.querySelectorAll('.sline')).map((row) => ({ item_id: (row.querySelector('select') as HTMLSelectElement).value,
      qty: Number((row.querySelector('input') as HTMLInputElement).value) })).filter((l) => l.qty > 0);
    if (!lines.length) return;
    try { await rpc('stock_request', { p: { id: crypto.randomUUID(), site_id: site.value, note: note.value.trim(), lines } }); close(); toast(tx('sent')); tab = 'supplies'; await refresh(); } catch { /* shown */ }
  });
}

// ---------- attendance ----------
function attendanceView() {
  const box = h('div', null, h('div', { class: 'empty' }, h('span', { class: 'spin sm', role: 'status', 'aria-label': '…' })));
  (async () => {
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const { data, error } = await sb.from('punches').select('id, kind, site_name, device_time, offline, voided, note').eq('employee_id', me.employee!.id)
      .gte('device_time', since).order('device_time', { ascending: false });
    if (error) { mount(box, h('div', { class: 'empty' }, errText(error))); return; }
    const list = (data ?? []) as Punch[];
    const time = (iso: string) => new Date(iso).toLocaleTimeString(lang === 'th' ? 'th-TH' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
    mount(box,
      h('div', { class: 'banner info' }, me.access.field ? tx('fieldOnly') : tx('noFieldAccess')),
      card(`${tx('last30')} (${list.length})`, list.length ? h('ul', { class: 'list' }, list.map((p) => h('li', { class: p.voided ? 'mut' : '' },
        h('div', { class: 'grow' }, h('div', null, h('b', null, d(p.device_time)), ` · ${time(p.device_time)}`),
          h('div', { class: 'xs mut' }, [p.site_name, p.offline ? tx('offline') : null, p.note].filter(Boolean).join(' · '))),
        p.voided ? h('span', { class: 'pill' }, tx('voided')) : h('span', { class: `pill ${p.kind === 'in' ? 'grn' : ''}` }, p.kind === 'in' ? tx('clockIn') : tx('clockOut'))))) : h('div', { class: 'empty' }, tx('nothing')), { flush: true }));
  })();
  return box;
}

// ---------- my phone ----------
function phoneView() {
  const box = h('div', null, h('div', { class: 'empty' }, h('span', { class: 'spin sm', role: 'status', 'aria-label': '…' })));
  const codeBox = h('div');
  const codeBtn = () => h('div', { class: 'row' }, h('button', { class: 'btn p', onclick: async () => {
    try {
      const r = await rpc<{ code: string; expires_at: string }>('activation_code_new', { p_employee: null });
      mount(codeBox, h('div', { class: 'dsec' }, tx('yourCode')), h('div', { class: 'code6' }, r.code), h('div', { class: 'mut sm' }, tx('codeValid')));
    } catch { /* shown */ }
  } }, tx('getCode')));
  (async () => {
    const { data } = await sb.rpc('my_phones');
    const phones = (data ?? []) as Phone[];
    const fieldUrl = location.origin + '/field/';
    // First setup: a QR code that opens the field app on the phone, then the steps
    if (!phones.length) {
      const qr = h('div', { class: 'qrbox' });
      qr.innerHTML = await QRCode.toString(fieldUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
      const step = (n: number, text: string, extra?: Node) => h('li', null, h('span', { class: 'pill amb' }, String(n)), h('div', { class: 'grow' }, h('div', null, text), extra ?? ''));
      mount(box, card(tx('setupTitle'), [
        h('ul', { class: 'list' },
          step(1, tx('setup1'), h('div', null, qr, h('div', { class: 'xs mut mono' }, fieldUrl))),
          step(2, tx('setup2')),
          step(3, tx('setup3')),
          step(4, tx('setup4'), h('div', null, codeBtn(), codeBox))),
      ]));
      return;
    }
    mount(box,
      card(tx('phones'), h('ul', { class: 'list' }, phones.map((p) => h('li', null,
        h('div', { class: 'grow' }, h('div', null, p.label ?? '—'), h('div', { class: 'xs mut' }, `${tx('activatedOn')} ${fmtDateTime(p.activated_at, lang)}`)),
        h('button', { class: 'btn sm ghost', onclick: async () => {
          if (!confirm(tx('removeAsk'))) return;
          try { await rpc('phone_remove', { p_device: p.device_key, p_employee: null }); toast(tx('saved')); render(); } catch { /* shown */ }
        } }, tx('removePhone'))))), { flush: true }),
      card(tx('newPhone'), [h('div', { class: 'mut sm' }, tx('newPhoneHelp')), h('div', { class: 'xs mut mono' }, fieldUrl), codeBtn(), codeBox]));
  })();
  return box;
}

// ---------- report an incident (ISO 27001: every employee reports security events) ----------
type MyInc = { id: string; ref: string; title: string; category: string; severity: string; status: string; occurred_at: string; site_name: string | null };
let myIncs: MyInc[] = [];
const incPill = (s: string) => h('span', { class: `pill ${s === 'closed' ? 'grn' : s === 'reported' ? 'amb' : ''}` }, tx(('inc_' + s) as TKey) ?? s);
function incidentView() {
  return [h('div', { class: 'banner info' }, tx('incHelp')),
    card(tx('incMine'), myIncs.length ? h('ul', { class: 'list' }, myIncs.map((i) => h('li', null,
      h('div', { class: 'grow' }, h('div', null, i.title), h('div', { class: 'xs mut' }, [i.ref, t(('cat' + i.category[0].toUpperCase() + i.category.slice(1)) as never), t(('sev' + i.severity[0].toUpperCase() + i.severity.slice(1)) as never), fmtDateTime(i.occurred_at, lang), i.site_name].filter(Boolean).join(' · '))),
      incPill(i.status)))) : h('div', { class: 'empty' }, tx('incNone')), { flush: true })];
}
function reportIncident() {
  const title = h('input', { required: true, minlength: 3, maxlength: 200 }) as HTMLInputElement;
  const cats: [string, string][] = [['security', 'catSecurity'], ['safety', 'catSafety'], ['equipment', 'catEquipment'], ['environment', 'catEnvironment'], ['service', 'catService'], ['other', 'catOther']];
  const sevs: [string, string][] = [['low', 'sevLow'], ['medium', 'sevMedium'], ['high', 'sevHigh'], ['critical', 'sevCritical']];
  const cat = h('select', null, cats.map(([v, k]) => opt(v, t(k as never)))) as HTMLSelectElement;
  const sev = h('select', null, sevs.map(([v, k]) => opt(v, t(k as never), v === 'medium'))) as HTMLSelectElement;
  const now = new Date(); now.setSeconds(0, 0);
  const when = h('input', { type: 'datetime-local', required: true, value: new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }) as HTMLInputElement;
  const site = h('select', null, opt('', '—'), allSites.map((x) => opt(x.id, `${x.code} · ${x.name}`, x.id === emp.site_id))) as HTMLSelectElement;
  const desc = h('textarea', { rows: 3 }) as HTMLTextAreaElement;
  const action = h('textarea', { rows: 2 }) as HTMLTextAreaElement;
  const hurt = h('input', { type: 'checkbox' }) as HTMLInputElement;
  const { close } = sheet(t('reportIncident'), [h('div', { class: 'mut sm' }, tx('incFormHelp')),
    h('div', { class: 'fg' }, field(t('whatHappened'), title, { full: true }), field(t('category'), cat), field(t('severity'), sev), field(t('whenHappened'), when), field(t('site'), site),
      field(t('details'), desc, { full: true }), field(t('immediateAction'), action, { full: true })), h('label', { class: 'chk' }, hurt, ' ', t('injuries'))] as Node[],
  [h('button', { type: 'submit', class: 'btn p' }, t('send'))], async () => {
    try {
      await rpc('report_incident', { p_id: crypto.randomUUID(), p_title: title.value.trim(), p_category: cat.value, p_severity: sev.value, p_occurred_at: new Date(when.value).toISOString(),
        p_description: desc.value.trim() || null, p_site: site.value || null, p_asset: null, p_injuries: hurt.checked, p_immediate_action: action.value.trim() || null });
      close(); toast(tx('incSent')); tab = 'incident'; await refresh();
    } catch { /* shown */ }
  });
}

// ---------- my visitors ----------
type MyVis = { id: string; ref: string; full_name: string; company: string | null; purpose: string | null; expected_on: string; status: string; site_name: string | null; checked_in_at: string | null; checked_out_at: string | null };
let myVis: MyVis[] = [];
function visitorsView() {
  const up = myVis.filter((v) => !['out', 'cancelled'].includes(v.status)), past = myVis.filter((v) => ['out', 'cancelled'].includes(v.status));
  const row = (v: MyVis) => h('li', null, h('div', { class: 'grow' }, h('div', null, v.full_name, v.company ? h('span', { class: 'mut' }, ` · ${v.company}`) : null),
    h('div', { class: 'xs mut' }, [v.ref, d(v.expected_on), v.site_name, v.purpose].filter(Boolean).join(' · '))),
    h('span', { class: `pill ${v.status === 'in' ? 'grn' : v.status === 'expected' ? 'amb' : ''}` }, tx(('vs_' + v.status) as TKey) ?? v.status),
    v.status === 'expected' ? h('button', { class: 'btn sm ghost', onclick: () => editVisitor(v) }, t('edit')) : null,
    v.status === 'expected' ? h('button', { class: 'btn sm ghost', onclick: async () => { if (!confirm(tx('visCancelQ'))) return; try { await rpc('visitor_cancel', { p_id: v.id }); toast(tx('saved')); await refresh(); } catch { /* shown */ } } }, tx('cancelReq')) : null);
  return [h('div', { class: 'banner info' }, tx('visHelp')),
    card(`${tx('visUpcoming')} (${up.length})`, up.length ? h('ul', { class: 'list' }, up.map(row)) : h('div', { class: 'empty' }, tx('visNone')), { flush: true }),
    past.length ? card(tx('visPast'), h('ul', { class: 'list' }, past.slice(0, 30).map(row)), { flush: true }) : null];
}
function editVisitor(v?: MyVis) {
  const name = h('input', { required: true, value: v?.full_name ?? '' }) as HTMLInputElement;
  const company = h('input', { value: v?.company ?? '' }) as HTMLInputElement;
  const phone = h('input', { type: 'tel' }) as HTMLInputElement;
  const purpose = h('input', { value: v?.purpose ?? '' }) as HTMLInputElement;
  const on = h('input', { type: 'date', required: true, value: v?.expected_on ?? new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10) }) as HTMLInputElement;
  const site = h('select', { required: true }, allSites.map((x) => opt(x.id, `${x.code} · ${x.name}`, x.id === emp.site_id))) as HTMLSelectElement;
  const note = h('input') as HTMLInputElement;
  const { close } = sheet(v ? `${t('edit')} · ${v.ref}` : tx('visNew'), [h('div', { class: 'fg' }, field(tx('visName'), name), field(tx('visCompany'), company), field(tx('visPhone'), phone, { help: tx('visPhoneHelp') }),
    field(tx('visPurpose'), purpose), field(tx('visDate'), on), field(t('site'), site), field(t('note'), note, { full: true }))] as Node[],
  [h('button', { type: 'submit', class: 'btn p' }, t('save'))], async () => {
    try { await rpc('visitor_save', { p: { id: v?.id ?? '', full_name: name.value, company: company.value, phone: phone.value, purpose: purpose.value, expected_on: on.value, site_id: site.value, note: note.value } });
      close(); toast(tx('visSaved')); tab = 'visitors'; await refresh(); } catch { /* shown */ }
  });
}

start().catch((e) => mount(root, h('div', { class: 'auth' }, h('div', { class: 'box' }, errText(e), h('button', { class: 'go', onclick: () => location.reload() }, t('retry'))))));

// ---------- Self Apps that used to open other platforms: now pages of the Self service portal ----------
// (the same pages the field app shows; self/self.ts and self/pr.ts are copied from apps/field in the portal repository)
let learning = false, prOpen: Req | null = null;
let prCats: Parameters<typeof newReqSheet>[0] = [];
/** A tab whose content loads with its own database calls. */
function later(p: Promise<Node[]>): Node {
  const box = h('div', null, h('div', { class: 'empty' }, h('span', { class: 'spin sm', role: 'status', 'aria-label': '…' })));
  p.then((nodes) => box.replaceChildren(...nodes.filter(Boolean)), (e) => box.replaceChildren(h('div', { class: 'banner bad' }, errText(e))));
  return box;
}
function openLearning(courseId: string | null) {
  tab = 'mytraining'; learning = true; openCourse(courseId); history.replaceState(null, '', '#mytraining'); window.scrollTo(0, 0); render();
}

async function assetsView(): Promise<Node[]> {
  const [ho, as] = await Promise.all([
    handoversCard(me, () => void refresh()),
    sb.from('assets').select('id, code, name, name_th, asset_type, group_name, make, model, serial_no').eq('assigned_to', me.employee!.id).neq('status', 'retired').order('code'),
  ]);
  if (as.error) throw as.error;
  const list = (as.data ?? []) as { id: string; code: string; name: string; name_th: string | null; asset_type: string | null; group_name: string | null; make: string | null; model: string | null; serial_no: string | null }[];
  return [ho ?? h('div'),
    card(`${tx('assetsHeld')} (${list.length})`, list.length ? h('ul', { class: 'list' }, list.map((a) => h('li', null,
      h('div', { class: 'grow' }, h('div', null, h('span', { class: 'ref' }, a.code), ' ', lang === 'th' && a.name_th ? a.name_th : a.name),
        h('div', { class: 'xs mut' }, [a.group_name, a.asset_type, a.make, a.model, a.serial_no].filter(Boolean).join(' · ')))))) : h('div', { class: 'empty' }, tx('nothing')), { flush: true }),
    h('div', { class: 'mut sm' }, tx('assetsHelp'))];
}

async function trainingView(): Promise<Node[]> {
  if (learning) return [h('button', { class: 'backbtn', onclick: () => { learning = false; leaveLearning(); render(); } }, '← ' + tx('mytraining')), ...(await learnApp(me, () => render()))];
  const done = await sb.from('trn_assignments').select('id, course_code, course_title, course_title_th, completed_on, result, score').eq('employee_id', me.employee!.id).eq('status', 'done').order('completed_on', { ascending: false }).limit(50);
  const rows = (done.data ?? []) as { id: string; course_code: string; course_title: string; course_title_th: string | null; completed_on: string | null; result: string | null; score: number | null }[];
  return [sesCard() ?? h('div'), trnCard(), centerCard(), licCard(),
    rows.length ? card(tx('trnDone'), h('ul', { class: 'list' }, rows.map((x) => h('li', null,
      h('div', { class: 'grow' }, h('div', null, lang === 'th' && x.course_title_th ? x.course_title_th : x.course_title),
        h('div', { class: 'xs mut' }, [x.course_code, x.completed_on ? d(x.completed_on) : null, x.score != null ? `${x.score}%` : null].filter(Boolean).join(' · ')))))), { flush: true }) : h('div')];
}

/** Add my own licence or certificate: Training's team checks it before it counts. */
function addLicence() {
  const name = h('input', { required: true }) as HTMLInputElement;
  const nameTh = h('input') as HTMLInputElement;
  const issuer = h('input') as HTMLInputElement;
  const issued = h('input', { type: 'date', max: new Date().toISOString().slice(0, 10) }) as HTMLInputElement;
  const expires = h('input', { type: 'date' }) as HTMLInputElement;
  const note = h('input') as HTMLInputElement;
  const file = h('input', { type: 'file', accept: 'application/pdf,image/png,image/jpeg', required: true }) as HTMLInputElement;
  const btn = h('button', { type: 'submit', class: 'btn p' }, t('save')) as HTMLButtonElement;
  const { close } = sheet(tx('licAddMine'), [h('div', { class: 'mut sm' }, tx('licAddHelp')),
    h('div', { class: 'fg' }, field(tx('licName'), name), field(tx('licNameTh'), nameTh), field(tx('licIssuer'), issuer), field(tx('licIssued'), issued),
      field(tx('licExpires'), expires, { help: tx('licExpiresHelp') }), field(tx('licFile'), file, { full: true }), field(tx('note'), note, { full: true }))], [btn], async () => {
    const f = file.files?.[0]; if (!f) return;
    if (f.size > 10e6 || !/^(application\/pdf|image\/png|image\/jpeg)$/.test(f.type)) { toast(tx('licFileBad'), 'err'); return; }
    btn.disabled = true;
    const path = `${me.employee!.id}/${crypto.randomUUID()}.${f.type === 'application/pdf' ? 'pdf' : f.type === 'image/png' ? 'png' : 'jpg'}`;
    const up = await sb.storage.from('trn-licences').upload(path, f, { contentType: f.type, upsert: false });
    if (up.error) { toast(errText(up.error), 'err'); btn.disabled = false; return; }
    try {
      await rpc('trn_licence_save', { p: { id: '', employee_id: me.employee!.id, name: name.value, name_th: nameTh.value, issuer: issuer.value, issued_on: issued.value,
        expires_on: expires.value, course_id: '', note: note.value, file_path: path, renews_id: '' } });
    } catch { btn.disabled = false; return; }
    close(); toast(tx('licSent')); await refresh();
  });
}

async function purchaseView(): Promise<Node[]> {
  const m = await loadMine(me.employee!.id);
  prCats = m?.cats ?? [];
  if (prOpen && m) {
    const r = [...m.reqs, ...m.toApprove].find((x) => x.id === prOpen!.id);
    if (r) return reqView(r, m, { back: () => { prOpen = null; render(); }, again: () => render(), myId: me.employee!.id, ensureMfa: () => ensureMfa(root, () => render()) });
    prOpen = null;
  }
  return mineView(m, { open: (r) => { prOpen = r; window.scrollTo(0, 0); render(); }, again: () => render(), newReq: () => void newReqSheet(prCats, null, () => render()) });
}

async function docsView(): Promise<Node[]> {
  const { data, error } = await sb.rpc('dc_library');
  if (error) throw error;
  const list = (data ?? []) as { id: string; no: string; title: string; title_th: string | null; type_name: string; unit_name: string; version: string; effective_on: string | null; read_ack: boolean; acked: boolean; pdf_path: string | null; from_design?: boolean; form_path?: string | null; form_name?: string | null }[];
  const openPdf = async (path: string | null) => {
    if (!path) return;
    const w = window.open('', '_blank');
    if (w) w.opener = null;
    const r = await sb.storage.from('dc-files').createSignedUrl(path, 300);
    if (r.error || !r.data) { w?.close(); toast(errText(r.error), 'err'); return; }
    if (w) w.location.href = r.data.signedUrl; else if (!window.open(r.data.signedUrl, '_blank')) location.href = r.data.signedUrl;
  };
  const todo = list.filter((x) => x.read_ack && !x.acked);
  let q = '', ty = '';
  const ul = h('ul', { class: 'list' });
  const shown = () => list.filter((x) => (!q || `${x.no} ${x.title} ${x.title_th ?? ''}`.toLowerCase().includes(q)) && (!ty || x.type_name === ty));
  const draw = () => ul.replaceChildren(...(shown().length ? shown().map((x) => h('li', null,
    h('div', { class: 'grow' }, h('div', null, h('span', { class: 'ref' }, x.no), ' ', lang === 'th' && x.title_th ? x.title_th : x.title),
      h('div', { class: 'xs mut' }, [x.type_name, x.unit_name, `v${x.version}`, x.effective_on ? d(x.effective_on) : null].filter(Boolean).join(' · '))),
    h('div', { class: 'row' },
      x.pdf_path ? h('button', { class: 'btn sm', onclick: () => openPdf(x.pdf_path) }, t('fDocsOpen')) : x.from_design ? h('a', { class: 'btn sm', href: `../documents/#view=${x.id}` }, t('fDocsView')) : null,
      x.form_path ? h('button', { class: 'btn sm', title: x.form_name ?? '', onclick: () => openPdf(x.form_path!) }, t('fDocsForm')) : null,
      x.read_ack && !x.acked ? h('button', { class: 'btn sm p', onclick: async () => { const r = await sb.rpc('dc_ack', { p_doc: x.id }); if (r.error) { toast(errText(r.error), 'err'); return; } toast(tx('saved')); render(); } }, t('fDocsRead')) : null,
      x.read_ack && x.acked ? h('span', { class: 'pill grn' }, '✓') : null))) : [h('li', null, h('div', { class: 'empty grow' }, t('wNothing')))]));
  draw();
  const types = [...new Set(list.map((x) => x.type_name))].sort();
  return [
    todo.length ? h('div', { class: 'banner warn' }, `${todo.length} ${t('fDocsToRead')}`) : h('div'),
    list.length ? h('div', { class: 'filters' },
      h('input', { type: 'search', placeholder: tx('docsSearch'), oninput: (e: Event) => { q = (e.target as HTMLInputElement).value.trim().toLowerCase(); draw(); } }),
      h('select', { onchange: (e: Event) => { ty = (e.target as HTMLSelectElement).value; draw(); } }, h('option', { value: '' }, tx('docsAllTypes')), ...types.map((x) => h('option', { value: x }, x)))) : h('div'),
    card(`${t('saDocs')} (${list.length})`, list.length ? ul : h('div', { class: 'empty' }, t('fDocsNone')), { flush: true }),
  ];
}
