/* Gram Hisab — screens */
'use strict';

let view = 'home';
let sellDraft = null;
let eventDraft = null;
let lotDraft = null;
let recFilter = { kind: 'all', lot: '' , limit: 150 };
let buyDraft = null;
let reportTab = 'profit', reportPeriod = 'month';

// ---------- sheet + toast ----------
let sheetBackFn = null;   // set by a sheet opened on top of another (day view over the calendar)
function sheetBack() { const f = sheetBackFn; sheetBackFn = null; if (f) { f(); return true; } return false; }
function openSheet(html, isAsk) {
  if (!isAsk && pendingAsk) cancelAsk();
  if (!isAsk) sheetBackFn = null;
  $('#sheet').innerHTML = '<div class="grab"></div>' + html;
  if (typeof addHistPill === 'function') addHistPill('#sheet');
  $('#sheetWrap').classList.remove('hidden');
  $('#sheet').scrollTop = 0;
}
function closeSheet(fromAsk) {
  $('#sheetWrap').classList.add('hidden');
  $('#sheet').innerHTML = '';
  if (!fromAsk && pendingAsk) cancelAsk();
}
const sheetOpen = () => !$('#sheetWrap').classList.contains('hidden');

let toastTimer = null, toastUndo = null;
function toast(msg, undoId, isRestore) {
  const el = $('#toast');
  toastUndo = undoId ? { id: undoId, restore: !!isRestore } : null;
  el.innerHTML = `<span>${esc(msg)}</span>${undoId ? `<button data-act="toastUndo">UNDO</button>` : ''}`;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), undoId ? 7000 : 4500);
}

// ---------- navigation ----------
function go(v) {
  if (v === 'lots' || v === 'records') { reportTab = v; v = 'reports'; }
  if (v === 'settings' && view !== 'settings') settingsTab = section || 'kheti';
  view = v;
  if (VIEW_SECTION[v]) setSection(VIEW_SECTION[v]);
  $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  $$('.navbtn').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  renderView(v);
  window.scrollTo(0, 0);
}
function render() {
  renderHeader();
  const active = document.activeElement;
  if (active && $('#v-' + view) && $('#v-' + view).contains(active) && /INPUT|TEXTAREA|SELECT/.test(active.tagName)) return;
  renderView(view);
}
function renderView(v) {
  ({ credit: renderCredit, mill: renderMill, millreport: renderMillReport, kheti: renderKheti, kwork: renderKWork, kmachines: renderKMachines, workers: renderWorkers, kreports: renderKReports, home: renderHome, sell: renderSell, buy: renderBuy, shop: renderShop, reports: renderReports, settings: renderSettings })[v]();
  if (typeof addHistPill === 'function') addHistPill('#v-' + v);
}
function renderHeader() {
  const t = today(), b = adToBs(t), d = new Date();
  $('#topDate').textContent = DAY[d.getDay()] + ', ' + BS_MONTHS[b.m - 1] + ' ' + b.d + ', ' + b.y + ' · 👤 ' + currentUser();
  $('#priceChip').innerHTML = '💰 Prices';
  $('#calBtn').innerHTML = calTile(true);
  $('#priceChip').classList.toggle('hidden', section !== 'poultry');
  if (isOldApp()) $('.appname').textContent = 'ग्राम हिसाब (पुरानो)';
  updateSyncDot();
}

// ---------- HOME ----------
function renderHome() {
  const t = today();
  const td = periodStats(t, t), wk = periodStats(addDays(t, -6), t), mo = periodStats(bsMonthStart(t), t);
  const st = computeStats();
  const act = currentLotsFirst(activeLots(), st);
  const flags = computeFlags().filter(f => f.act !== 'countCheck'); // count reminders are not shown on the chicken home
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = addDays(t, -i); days.push({ d, s: periodStats(d, d) }); }
  const max = Math.max(1, ...days.map(x => x.s.amount));
  const recent = recentRecords(6);

  $('#v-home').innerHTML = `
    ${moveBannerHtml()}${removeOldBannerHtml()}
    ${updateBannerHtml()}
    ${flags.map(f => `<button class="flag ${f.cls}" data-act="${f.act}" ${f.id ? `data-id="${f.id}"` : ''}><span class="fi">${f.icon}</span><span>${esc(f.text)}</span><span class="go">${f.go}</span></button>`).join('')}

    <div class="card today">
      <div class="todayhead"><div class="label">🐔 Today · ${td.count} sale${td.count === 1 ? '' : 's'}</div><b class="todayamt">${money(td.amount)}</b></div>
      <div class="grid4 todaystats">
        <div class="stat" data-act="dayKind" data-v="live" data-d="${t}"><b>🐔 ${td.liveBirds}</b><span>Live · ${nfmt(round(td.liveKg, 1))} kg</span><em>${money(td.liveAmt)}</em></div>
        <div class="stat" data-act="dayKind" data-v="meat" data-d="${t}"><b>🔪 ${nfmt(round(td.meatKg, 1))}<small>kg</small></b><span>Meat sold${td.partsAmt ? ' +🍗' : ''}</span><em>${money(td.meatAmt + td.partsAmt)}</em></div>
        <div class="stat" data-act="dayKind" data-v="cut" data-d="${t}"><b>✂️ ${td.cutBirds}</b><span>Cut${td.cutMeat ? ' · ' + nfmt(round(td.cutMeat, 1)) + 'kg' : ''}</span><em>${(() => { const m = typeof meatOnHand === 'function' ? meatOnHand().reduce((a, x) => a + x.kg, 0) : 0; return m ? nfmt(round(m, 1)) + ' kg left' : '&nbsp;'; })()}</em></div>
        <div class="stat" data-act="dayKind" data-v="grain" data-d="${t}"><b>🌾 ${td.grainKg ? grainQtyText(td.grainKg).split(' ')[0] : 0}</b><span>${td.grainKg ? grainQtyText(td.grainKg).split(' ')[1] + ' grain' : 'Grain'}</span><em>${money(td.grainAmount)}</em></div>
      </div>
      ${homeSaleHtml()}
    </div>

    ${meatOnHandHtml()}
    ${chickMiniCards()}

    <div class="grid4" style="margin-bottom:12px">
      <button class="btn ghost qact" data-act="cutNew"><span>✂️</span>Cut</button>
      <button class="btn ghost qact" data-act="askLeft"><span>🐔</span>Birds left</button>
      <button class="btn ghost qact" data-act="openStock"><span>📦</span>Stock</button>
      <button class="btn ghost qact" data-act="openReport"><span>📊</span>Profit</button>
    </div>

    <div class="row between"><h2>Active lots ${act.length ? `<span class="pill">${act.length}</span>` : ''}</h2>
      <span class="row" style="gap:6px">${act.length > 1 ? `<button class="btn sm ghost" data-act="foldAll">${openLotIds().some(id => act.some(l => l.id === id)) ? '☰ List' : '▾ Open'}</button>` : ''}<button class="btn sm primary" data-act="newLot">+ New lot</button></span></div>
    ${act.length ? act.map(l => lotCard(l, st[l.id])).join('') : `<div class="card empty"><div class="e">🐣</div><p><b>No active lots.</b><br>Add your first lot to start.</p><button class="btn big primary" data-act="newLot">+ Add lot</button></div>`}

    <h2>Sales — last 7 days <span class="small muted" style="font-weight:600">· tap a bar</span></h2>
    <div class="card"><div class="bars">${days.map(x => `<div class="bar ${x.d === t ? 'today' : ''}" data-act="dayDetail" data-d="${x.d}" style="cursor:pointer"><em>${x.s.amount ? shortMoney(x.s.amount) : ''}</em><i style="height:${Math.round(x.s.amount / max * 100)}%"></i><small>${x.d === t ? 'Today' : adToBs(x.d).d}</small></div>`).join('')}</div></div>

    <h2>🕒 Recent entries <span class="small muted" style="font-weight:600">· newest entered first · tap to edit</span></h2>
    ${recent.length ? recent.map(itemHtml).join('') : '<p class="muted">Nothing recorded yet. Tap 🎤 and say “sold 2 kg meat”.</p>'}
    ${recent.length ? '<button class="btn big ghost" data-act="go" data-view="records">See all records</button>' : ''}
  `;
}

function shortMoney(n) { return n >= 10000000 ? round(n / 10000000, 1) + 'Cr' : n >= 100000 ? round(n / 100000, 1) + 'L' : n >= 1000 ? round(n / 1000, 1) + 'k' : String(Math.round(n)); }

// A lot is "finished" when no bird is left, or none of its main type (the first in its mix — broiler) is left.
// Finished lots go to the end of every lot list, so the lot being sold now is on top without scrolling.
function lotFinished(l, s) {
  if (!s) return false;
  const main = s.byBreed[lotBreeds(l)[0]];
  return s.remaining <= 0 || !!(main && main.remaining <= 0);
}
function currentLotsFirst(list, st) {
  st = st || computeStats();
  return list.filter(l => !lotFinished(l, st[l.id])).concat(list.filter(l => lotFinished(l, st[l.id])));
}
// Folding: at most 3 lot cards open; closed lots start folded. Remembered on this phone.
const MAX_OPEN_LOTS = 3;
function openLotIds() {
  if (!Array.isArray(db.meta.unfolded)) db.meta.unfolded = currentLotsFirst(activeLots()).slice(0, MAX_OPEN_LOTS).map(l => l.id);
  return db.meta.unfolded;
}
function isUnfolded(id) { return openLotIds().includes(id); }
function toggleLot(id) {
  let list = openLotIds().filter(x => lotById(x));
  if (list.includes(id)) list = list.filter(x => x !== id);
  else { list.push(id); while (list.length > MAX_OPEN_LOTS) list.shift(); }
  db.meta.unfolded = list;
  persist();
}
// exact rupees on lot cards (no "1L" / "95.5k": every sale must be seen to add up)
const rs = n => NF0.format(Math.round(Number(n) || 0));
// what happened in one lot on one day
function lotDay(lotId, d) {
  const o = { liveBirds: 0, liveKg: 0, cut: 0, meatKg: 0, dead: 0, amount: 0, n: 0 };
  for (const id in db.records) {
    const r = db.records[id];
    if (hidden(r) || r.lotId !== lotId || r.date !== d) continue;
    if (r.kind === 'sale') { o.n++; o.amount += Number(r.amount) || 0; if (r.type === 'live') { o.liveBirds += Number(r.birds) || 0; o.liveKg += Number(r.kg) || 0; } else if (r.type === 'meat') { o.meatKg += Number(r.kg) || 0; o.cut += Number(r.birds) || 0; } }
    else if (r.kind === 'event' && r.type === 'cut') { o.cut += Number(r.count) || 0; o.n++; }
    else if (r.kind === 'event' && r.type === 'dead') { o.dead += Number(r.count) || 0; o.n++; }
  }
  return o;
}
function lotDayText(o) {
  return [o.liveBirds || o.liveKg ? `🐔 ${o.liveBirds} live` : '', o.cut ? `✂️ ${o.cut} cut` : '', o.meatKg ? `🔪 ${nfmt(round(o.meatKg, 2))} kg` : '', o.dead ? `💀 ${o.dead}` : ''].filter(Boolean).join(' · ');
}
// birds still in the lot: about how many kg and rupees if sold live at today's price
function lotLeftValue(l, s) {
  let kg = 0, v = 0;
  Object.keys(s.byBreed).forEach(b => { const k = Math.max(0, s.byBreed[b].remaining) * estBirdKg(l, b, today()).kg; kg += k; v += k * priceFor('live', b); });
  return { kg, rs: v };
}
function lotCard(l, s) {
  const low = Number(getSet('lowStock')) || 0;
  const no = lotVoiceNo(l), t = today(), td = lotDay(l.id, t), tdText = lotDayText(td);
  if (!isUnfolded(l.id)) {
    return `<button class="card lot tight ${lotColor(l)}" data-act="toggleLot" data-id="${l.id}" style="width:100%;text-align:left;display:flex;align-items:center;gap:10px;margin-bottom:8px">
      <span style="font-size:20px;color:var(--muted)">▸</span>
      <span style="min-width:0;flex:1"><b style="font-size:18px;word-break:break-all">${esc(l.name)}</b>
        <span class="small muted" style="display:block">${no ? 'Lot ' + no + ' · ' : ''}${esc(mixLabel(l))} · Day ${s.age}${l.closed ? ' · Closed' : ''}${s.revenue ? ' · sales Rs ' + rs(s.revenue) : ''}</span>
        ${!l.closed && lotFinished(l, s) ? `<span class="small lotdone">${s.remaining <= 0 ? 'No birds left' : 'No ' + esc(breedName(lotBreeds(l)[0])) + ' left'}</span>` : ''}
        ${td.n && !l.closed ? `<span class="small lottoday">Today: ${tdText}${td.amount ? ' · <b>+Rs ' + rs(td.amount) + '</b>' : ''}</span>` : ''}</span>
      <span style="text-align:right"><b style="font-size:24px;color:${s.remaining <= low && !l.closed ? 'var(--red)' : 'var(--green)'}">${s.remaining}</b><span class="label" style="display:block;font-size:10px">left</span></span>
    </button>`;
  }
  const lv = lotLeftValue(l, s);
  const line = (attrs, label, detail, right, cls) => `<div class="lline ${cls || ''}" ${attrs}><span><b>${label}</b>${detail ? ` <i>${detail}</i>` : ''}</span><b class="r">${right}</b></div>`;
  return `<div class="card lot lotopen ${lotColor(l)}">
    <div class="row between" style="align-items:flex-start;gap:8px">
      <button data-act="toggleLot" data-id="${l.id}" style="text-align:left;min-width:0;flex:1">
        <div class="lotname"><span style="font-size:14px;color:var(--muted)">▾</span> ${esc(l.name)}</div>
        <div class="lotmeta">${no ? `<span class="pill blue">Lot ${no}</span> ` : ''}${lotBreeds(l).map(b => `<span class="pill purple">${esc(breedName(b))}</span>`).join(' ')}${!l.closed && lotFinished(l, s) ? ` <span class="pill red">${s.remaining <= 0 ? 'No birds left' : 'No ' + esc(breedName(lotBreeds(l)[0])) + ' left'}</span>` : ''}
          <span class="small muted">Day ${s.age} · ${fmtDate(l.startDate)} · ≈ ${nfmt(estBirdKg(l, lotBreeds(l)[0], today()).kg)} kg/bird</span></div>
      </button>
      <div class="remain ${s.remaining <= low ? 'low' : ''}"><div class="huge">${s.remaining}</div><div class="label">left</div></div>
    </div>
    ${s.mixed ? `<div class="lotbreeds">${Object.keys(s.byBreed).map(b => `<span><b>${s.byBreed[b].remaining}</b> ${esc(breedName(b))}</span>`).join('')}</div>` : ''}
    <div class="lotflow">
      <div class="stat" ${ent(l, 'chicks')}><b>${s.totalIn}</b><span>In ›</span></div>
      <div class="stat" ${ent(l, 'dead')}><b>${s.dead}</b><span>Dead${s.chicks ? ' ' + round(s.mortality, 1) + '%' : ''} ›</span></div>
      <div class="stat" ${ent(l, 'live')}><b>${s.soldBirds}</b><span>Live ›</span></div>
      <div class="stat" ${ent(l, 'cut')}><b>${s.cutBirds}</b><span>Cut ›</span></div>
    </div>
    <div class="grid3 lotmoney">
      <div class="stat" ${ent(l, 'sales')}><b>${rs(s.revenue)}</b><span>Sales Rs ›</span></div>
      <div class="stat" ${ent(l, 'buy')} style="background:var(--red-l)"><b style="color:var(--red)">${rs(s.expenses)}</b><span>Spent Rs ›</span></div>
      <div class="stat" style="background:${s.profit >= 0 ? 'var(--green-l)' : 'var(--red-l)'}"><b style="color:${s.profit >= 0 ? 'var(--green)' : 'var(--red)'}">${s.profit < 0 ? '−' : ''}${rs(Math.abs(s.profit))}</b><span>${s.profit >= 0 ? 'Profit' : 'Loss'} Rs</span></div>
    </div>
    <div class="lotlines">
      ${line(`data-act="dayDetail" data-d="${t}" data-id="${l.id}"`, '📅 Today', td.n ? tdText : 'no entry yet', td.amount ? '+Rs ' + rs(td.amount) + ' ›' : '›', 'tday')}
      ${s.liveKg || s.soldBirds ? line(ent(l, 'live'), '🐔 Live', `${kgs(round(s.liveKg, 1))}${s.soldBirds ? ' · ' + nfmt(round(s.liveKg / s.soldBirds, 2)) + ' kg/bird' : ''}`, 'Rs ' + rs(s.liveRev) + ' ›') : ''}
      ${s.meatKg ? line(ent(l, 'meat'), '🔪 Meat', `${kgs(round(s.meatKg, 1))} · Rs ${rs(s.meatRev / s.meatKg)}/kg`, 'Rs ' + rs(s.meatRev) + ' ›') : ''}
      ${s.partsKg ? line(ent(l, 'parts'), '🍗 Khutta-tauko', kgs(round(s.partsKg, 1)), 'Rs ' + rs(s.partsRev) + ' ›') : ''}
      ${s.meatStock ? line('data-act="meatOpen"', '✂️ Cut meat on hand', 'not sold yet', kgs(s.meatStock) + ' ›') : ''}
      ${!l.closed && s.remaining > 0 && lv.rs ? line('', `🐔 ${s.remaining} left`, `≈ ${rs(lv.kg)} kg if sold live`, '≈ Rs ' + rs(lv.rs), 'est') : ''}
    </div>
    ${grainChips(s, l)}
    <div class="small muted lotspent">Spent = chicks ${money(s.costChicks)} · grain ${money(s.costFeed)} · medicine ${money(s.costMed)}${s.costOther ? ' · other ' + money(s.costOther) : ''}</div>
    ${l.closed ? '' : `<div class="actions">
      <button class="btn sm primary" data-act="sellLot" data-id="${l.id}">+ Sale</button>
      <button class="btn sm" data-act="addEvent" data-id="${l.id}" data-type="dead">💀 Dead</button>
      <button class="btn sm" data-act="addEvent" data-id="${l.id}" data-type="feed">🌾 Feed</button>
      <button class="btn sm" data-act="countCheck" data-id="${l.id}">🔢 Count</button>
    </div>`}
    <button class="btn sm ghost lotmore" data-act="openLot" data-id="${l.id}">📋 Lot details, daily sales & history ›</button>
  </div>`;
}

// "6:42 PM · Roshan · ✎ edited by Hari"
// when it was ENTERED (date + time) and by whom; the record's own date is shown separately
function whoWhen(r) {
  const who = r.by || r.device || '';
  return `🕒 entered ${r.createdAt ? fmtStamp(r.createdAt) : ''} · 👤 ${esc(who)}${r.editedBy ? `<span class="edsep"> · </span><span class="edn" style="color:var(--amber-d)">✎ edited${r.editedAt ? ' ' + fmtStamp(r.editedAt) : ''}${r.editedBy !== who ? ' by ' + esc(r.editedBy) : ''}</span>` : ''}`;
}
function auditLine(a, showWhat) {
  const icon = { create: '➕', edit: '✎', delete: '🗑', restore: '↺', archive: '🗄', unarchive: '↺' }[a.action] || '•';
  const verb = { create: 'added', edit: 'changed', delete: 'deleted', restore: 'restored', archive: 'archived', unarchive: 'restored' }[a.action] || a.action;
  const ch = a.changes ? Object.keys(a.changes).map(k => `<b>${esc(FIELD_LABEL[k] || k)}</b> ${esc(fmtField(k, a.changes[k][0]))} → ${esc(fmtField(k, a.changes[k][1]))}`).join('<br>') : '';
  return `<div class="line" style="align-items:flex-start;gap:10px"><span style="min-width:0">${icon} <b>${esc(a.by || '')}</b> ${verb}${showWhat ? ': ' + esc(a.summary || '') : ''}
      ${ch && a.action === 'edit' ? `<div class="small" style="margin-top:3px">${ch}</div>` : ''}</span><span class="small muted" style="white-space:nowrap;text-align:right">${fmtDate(iso(new Date(a.at)))}<br>${fmtTime(a.at)}</span></div>`;
}
function historyHtml(id) {
  if (!id) return '';
  const list = auditsFor(id);
  const r = db.records[id];
  return `<details class="hist" data-n="${list.length || 1}" style="margin-top:12px"${list.length > 1 ? ' open' : ''}><summary class="small" style="font-weight:800;color:var(--muted)">📜 History (${list.length || 1})</summary>
    <div class="summary small" style="margin-top:6px">${list.length ? list.map(a => auditLine(a, false)).join('') : `<div class="line"><span>➕ <b>${esc((r && (r.by || r.device)) || '')}</b> added</span><span class="muted">${r ? fmtStamp(r.createdAt) : ''}</span></div>`}</div></details>`;
}
const POULTRY_LOG_KINDS = ['sale', 'grainsale', 'purchase', 'event', 'lot'];
let logAll = false;
function renderLog() {
  const users = knownUsers();
  const f = recFilter.logUser || '';
  const list = Object.values(db.records).filter(r => r.kind === 'audit' && (!f || r.by === f) && (logAll || POULTRY_LOG_KINDS.includes(r.refKind))).sort((a, b) => b.at - a.at);
  const el = logAll ? $('#fullLog') : $('#repBody');
  if (!el) return;
  el.innerHTML = `
    <div class="chips" style="margin-bottom:10px"><button class="chip sm ${!f ? 'on' : ''}" data-act="logUser" data-v="">Everyone</button>${users.map(u => `<button class="chip sm ${f === u ? 'on' : ''}" data-act="logUser" data-v="${esc(u)}">👤 ${esc(u)}</button>`).join('')}</div>
    ${list.length ? `<div class="summary small">${list.slice(0, 300).map(a => auditLine(a, true)).join('')}</div>` : '<div class="card empty"><div class="e">📜</div><p>No changes logged yet.</p></div>'}
    <p class="small muted">${logAll ? 'Every add, change, delete and archive in Kheti, chicken, shop and settings' : 'Chicken changes only (sales, purchases, process, lots). The full log is in ⚙️ Settings → Others'} — with the user, date and time, from every phone.</p>`;
}
function openFullLog() {
  logAll = true;
  openSheet(`<h2>📜 Change log</h2><div id="fullLog"></div><button class="btn big primary" data-act="closeSheet">Close</button>`);
  renderLog();
}
function openUserSwitch(first) {
  const users = knownUsers();
  openSheet(`<h2>👤 Who is using this phone?</h2>
    <p class="small muted">New entries are saved with this name, date and time.</p>
    <div class="choice">${users.map(u => `<button class="btn big ${u === currentUser() && !first ? 'primary' : 'ghost'}" data-act="pickUser" data-v="${esc(u)}">👤 ${esc(u)}</button>`).join('')}</div>
    <div class="field" style="margin-top:12px"><label>Or a new name</label><input id="newUser" placeholder="e.g. Ram" autocomplete="off"></div>
    <button class="btn big green" data-act="pickUserNew">✔ Use this name</button>`);
}
// grain used by a lot, per size: big bora number, kg small
function grainChips(s, l) {
  const gs = Object.keys(s.feedByGrade).filter(g => s.feedByGrade[g] > 0).sort();
  if (!gs.length) return '';
  const bag = bagKg();
  const total = gs.reduce((a, g) => a + s.feedByGrade[g], 0);
  return `<div class="grainrow">${gs.map(g => `<button class="gchip" ${l ? ent(l, 'feed:' + g) : ''}>🌾 ${esc(g)} <b>${nfmt(round(s.feedByGrade[g] / bag, 2))}</b> bora</button>`).join('')}
    <button class="gchip tot" ${l ? ent(l, 'feed') : ''}>Total <b>${nfmt(round(total / bag, 2))}</b> bora · ${nfmt(round(total, 1))} kg</button></div>`;
}
// ---- quick chicken sale typed on the Home card ----
function homeSaleState() {
  const act = activeLots();
  const h = db.meta.homeSale || (db.meta.homeSale = { type: getSet('defaultType') || 'meat' });
  const st = computeStats(), cur = currentLotsFirst(act, st)[0];
  if (!act.some(l => l.id === h.lotId)) h.lotId = cur ? cur.id : '';
  // the picked lot has just finished → move once to the current lot (not if the user picked the finished lot themself)
  else if (cur && h.keepLot !== h.lotId && lotFinished(lotById(h.lotId), st[h.lotId]) && !lotFinished(cur, st[cur.id])) h.lotId = cur.id;
  const lot = lotById(h.lotId);
  if (lot && !lotBreeds(lot).includes(h.breed)) h.breed = lotBreeds(lot)[0];
  return h;
}
function homeSaleCalc() {
  const h = homeSaleState(), lot = lotById(h.lotId);
  const v = k => num(($(`#v-home [data-hsale=${k}]`) || {}).value);
  const rate = priceFor(h.type, h.breed);
  let kg = v('kg'), amount = v('amount'), kgEst = false, told = false, r = rate;
  if (kg && amount) { r = round(amount / kg, 2); told = true; }
  else if (!kg && amount && rate) { kg = round(amount / rate, 2); kgEst = true; told = false; }
  else if (kg && !amount) amount = round(kg * rate, 2);
  let birds = v('birds'), est = null;
  if (h.type === 'parts') birds = 0;
  else if (lot && kg && birds == null) { est = saleBirdEstimate({ lotId: lot.id, breed: h.breed, type: h.type, kg, date: today() }); birds = est.birds; }
  return { h, lot, rate: r, defRate: rate, kg, amount, birds, kgEst, told, est };
}
function homeSaleHtml() {
  const act = currentLotsFirst(activeLots());
  if (!act.length) return `<button class="btn" style="margin-top:12px;width:100%" data-act="newLot">+ Add a lot to start selling</button>`;
  const h = homeSaleState(), lot = lotById(h.lotId), hsSt = computeStats();
  const chip = (act_, v, on, label, extra) => `<button class="chip sm ${on ? 'on' : ''}" data-act="${act_}" data-v="${v}" ${extra || ''}>${label}</button>`;
  return `<div class="hsale">
    <div class="chips hstypes">${chip('hsType', 'live', h.type === 'live', '🐔 Live')}${chip('hsType', 'meat', h.type === 'meat', '🔪 Meat')}${chip('hsType', 'parts', h.type === 'parts', '🍗 Khutta')}${chip('hsType', 'cut', h.type === 'cut', '✂️ Cut')}</div>
    ${act.length > 1 ? `<div class="chips hlots">${act.map(l => chip('hsLot', l.id, h.lotId === l.id, 'Lot ' + lotVoiceNo(l) + ' · ' + BS_MONTHS[lotBs(l).m - 1] + ' ' + lotBs(l).d + ' · 🐔' + ((hsSt[l.id] || {}).remaining || 0))).join('')}</div>` : ''}
    ${lot && lotBreeds(lot).length > 1 && h.type !== 'parts' ? `<div class="chips hrow">${lotBreeds(lot).map(b => chip('hsBreed', b, h.breed === b, esc(breedName(b)))).join('')}</div>` : ''}
    ${h.type === 'cut' ? `<form class="hshop" data-form="homeSale" style="grid-template-columns:1fr 1fr">
      <label><span>✂️ Birds cut</span><input data-hsale="birds" type="number" inputmode="numeric" placeholder="1, 2…" enterkeyhint="done"></label>
      <label><span>⚖️ Meat kg</span><input data-hsale="kg" type="number" inputmode="decimal" step="any" placeholder="auto" enterkeyhint="done"></label>
    </form>` : `<form class="hshop" data-form="homeSale">
      <label><span>⚖️ Kg</span><input data-hsale="kg" type="number" inputmode="decimal" step="any" placeholder="0"></label>
      <label><span>💰 Rs total</span><input data-hsale="amount" ${calcAttrs('#v-home [data-hsale=kg]')} placeholder="auto"></label>
      <label><span>${h.type === 'meat' ? '✂️ Cut' : '🐔 Birds'}</span><input data-hsale="birds" type="number" inputmode="numeric" placeholder="${h.type === 'parts' ? '—' : h.type === 'meat' ? '0' : 'auto'}" ${h.type === 'parts' ? 'disabled' : ''} enterkeyhint="done"></label>
    </form>`}
    <div class="small hsale-hint" id="hsaleHint">${esc(homeSaleHint())}</div>
    <button class="btn hsave" data-act="homeSaleSave">${h.type === 'cut' ? '✂️ Save cut (not a sale)' : '✔ Save sale'}</button>
  </div>`;
}
// ---- quick cut typed on the Home card: just the count; the meat is estimated unless weighed ----
function homeCutCalc() {
  const h = homeSaleState(), lot = lotById(h.lotId), v = k => num(($(`#v-home [data-hsale=${k}]`) || {}).value);
  const n = Math.round(v('birds') || 0), kg = v('kg');
  const per = learnedMeatPerBird(h.breed) || (lot ? estBirdKg(lot, h.breed, today()).kg * dressYield(h.breed) : 0);
  const st = lot ? computeStats()[lot.id] : null, left = st ? (st.byBreed[h.breed] || st).remaining : null;
  return { h, lot, n, meat: kg || round(n * per, 2), est: !kg, per, left };
}
function homeCutHint() {
  const c = homeCutCalc();
  if (!c.n) return `${breedName(c.h.breed)} · type how many birds you cut${c.per ? ` (≈ ${kgs(round(c.per, 2))} meat each)` : ''}${c.left != null ? ` · ${c.left} left` : ''}`;
  return `${c.n} bird${c.n > 1 ? 's' : ''} → ${c.est ? '≈ ' : ''}${kgs(c.meat)} meat${c.est ? ' (estimate — type kg if weighed)' : ''} · goes to meat on hand`;
}
function saveHomeCut() {
  const c = homeCutCalc();
  if (!c.lot) { toast('Add a lot first'); return; }
  if (!(c.n > 0)) { toast('How many birds did you cut? Type 1, 2…'); return; }
  if (c.left != null && c.n > c.left) { toast(`Only ${c.left} ${breedName(c.h.breed)} left in ${c.lot.name}`); return; }
  if (document.activeElement) document.activeElement.blur();
  const rec = { kind: 'event', type: 'cut', date: today(), lotId: c.lot.id, breed: c.h.breed, count: c.n, qty: round(c.meat, 3), note: '' };
  if (c.est) rec.qtyEst = true;
  put(rec); renderHome();
  toast(`✂️ Cut saved ✓ ${c.n} bird${c.n > 1 ? 's' : ''} → ${c.est ? '≈ ' : ''}${kgs(rec.qty)} meat on hand`, rec.id);
}
function homeSaleHint() {
  if (homeSaleState().type === 'cut') return homeCutHint();
  const c = homeSaleCalc();
  const what = c.h.type === 'parts' ? 'Khutta-tauko' : `${breedName(c.h.breed)} ${c.h.type}`;
  if (!c.kg && !c.amount) return `${what} · Rs ${nfmt(c.defRate)}/kg — type kg or the amount`;
  const meatNote = c.h.type === 'meat' ? (c.birds ? ` · ✂️ ${c.birds} cut` : c.est && c.est.stock != null ? ` · ${nfmt(round(c.est.stock, 1))} kg cut meat in stock${c.est.stock + 0.05 < c.kg ? ' ⚠' : ''}` : '') : '';
  return `${c.kgEst ? '≈ ' : ''}${nfmt(c.kg || 0)} kg × Rs ${nfmt(c.rate)} = ${money(c.amount || 0)}${c.h.type === 'parts' ? '' : c.h.type === 'meat' ? meatNote : ` · ${c.birds || 0} bird${c.birds === 1 ? '' : 's'}${c.est ? ' (auto)' : ''}`}`;
}
function saveHomeSale() {
  if (homeSaleState().type === 'cut') { saveHomeCut(); return; }
  const c = homeSaleCalc();
  if (!c.lot) { toast('Add a lot first'); return; }
  if (!c.kg && !c.amount) {
    // only a bird count typed in a sale → most likely a cut record
    const n = Math.round(num(($('#v-home [data-hsale=birds]') || {}).value) || 0);
    if (n > 0 && c.h.type !== 'parts') {
      ask({ title: `${n} bird${n > 1 ? 's' : ''} cut?`, sub: 'You typed only the birds, no kg or amount. A cut is not a sale — the meat goes to meat on hand.',
        buttons: [{ label: `✂️ Save ${n} cut (not a sale)`, value: 'cut', cls: 'green' }, { label: '💰 It is a sale — I will type the kg', value: 'sale' }],
        onAnswer: a => { if (a !== 'cut') { const k = $('#v-home [data-hsale=kg]'); if (k) k.focus(); return; }
          const h = homeSaleState(); h.type = 'cut'; persist(); renderHome(); const b = $('#v-home [data-hsale=birds]'); if (b) b.value = String(n); saveHomeCut(); } });
      return;
    }
    toast('Type the kg or the amount'); return;
  }
  if (!c.rate && !c.amount) { toast('Set the price first (💰 Prices)'); return; }
  if (c.h.type === 'live' && !(c.birds > 0)) { toast('How many birds? Type at least 1'); return; }
  if (document.activeElement) document.activeElement.blur();
  const sale = { kind: 'sale', date: today(), lotId: c.lot.id, breed: c.h.breed, type: c.h.type, kg: c.kg || 0, birds: c.birds || 0, rate: c.rate, amount: c.amount,
    invoice: '', flag: false, note: '' };
  if (c.kgEst) sale.kgEst = true;
  persist();
  saveSale(sale, c.told, false);
  renderHome();
}
// quick shop entry typed on the Home card
function saveHomeShop() {
  const v = k => num(($(`#v-home [data-hs=${k}]`) || {}).value);
  const rec = { kind: 'shop', date: today(), cash: v('cash') || 0, qr: v('qr') || 0, goods: v('goods') || 0, note: '' };
  if (!rec.cash && !rec.qr && !rec.goods) { toast('Type cash, QR or goods amount'); return; }
  if (document.activeElement) document.activeElement.blur();
  put(rec);
  const d = shopRange(today(), today());
  renderHome();
  toast(`Shop ✓ today: collected ${money(d.total)} · goods ${money(d.goods)}`, rec.id);
}
// ---- tap a number on a lot card → the entries behind it (edit / delete each) ----
const ent = (l, key) => `data-act="lotEntries" data-id="${l.id}" data-v="${key}"`;
const ENTRY_VIEWS = {
  sales: { title: '💰 All sales', f: r => r.kind === 'sale' },
  live: { title: '🐔 Live sales', f: r => r.kind === 'sale' && r.type === 'live' },
  meat: { title: '🔪 Meat sales', f: r => r.kind === 'sale' && r.type === 'meat' },
  parts: { title: '🍗 Khutta-tauko sales', f: r => r.kind === 'sale' && r.type === 'parts' },
  cut: { title: '✂️ Chickens cut', f: r => (r.kind === 'sale' && r.type === 'meat' && Number(r.birds) > 0) || (r.kind === 'event' && r.type === 'cut') },
  dead: { title: '💀 Deaths', f: r => r.kind === 'event' && r.type === 'dead' },
  chicks: { title: '🐣 Chicks & count changes', f: r => r.kind === 'event' && ['restock', 'adjust', 'check', 'soldfix'].includes(r.type) },
  buy: { title: '🛒 Everything spent', f: r => r.kind === 'purchase' || (r.kind === 'event' && (r.type === 'restock' || r.type === 'expense' || USAGE_TYPES.includes(r.type))) },
  feed: { title: '🌾 Grain (bought & used)', f: r => (r.kind === 'purchase' && r.category === 'feed') || (r.kind === 'event' && r.type === 'feed') },
  med: { title: '💊 Medicine, vitamin, vaccine', f: r => (r.kind === 'purchase' && ['medicine', 'vitamin', 'vaccine'].includes(r.category)) || (r.kind === 'event' && ['medicine', 'vitamin', 'vaccine'].includes(r.type)) },
  other: { title: '🧾 Other spending', f: r => (r.kind === 'purchase' && !['feed', 'medicine', 'vitamin', 'vaccine'].includes(r.category)) || (r.kind === 'event' && r.type === 'expense') }
};
// sales of a lot split into live / meat / khutta-tauko; each row filters the list below
function lotSalesSplitHtml(l, base) {
  const sales = all('sale').filter(r => r.lotId === l.id), sum = (t, k) => sales.filter(r => !t || r.type === t).reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const st = computeStats()[l.id] || {};
  const row = (k, icon, label, extra) => { const n = sales.filter(r => !k || r.type === k).length; return `<button class="line splitrow ${base === (k || 'sales') ? 'on' : ''}" data-act="lotEntries" data-id="${l.id}" data-v="${k || 'sales'}">
    <span>${icon} <b>${label}</b> <span class="muted">(${n})</span>${extra ? `<br><span class="small muted">${extra}</span>` : ''}</span>
    <b style="text-align:right">${k === 'parts' || !k ? '' : kgs(sum(k, 'kg')) + '<br>'}${!k ? kgs(sum('live', 'kg') + sum('meat', 'kg')) + '<br>' : ''}<span style="color:var(--green)">${money(sum(k, 'amount'))}</span></b></button>`; };
  const lv = sum('live', 'kg'), mt = sum('meat', 'kg'), lb = sum('live', 'birds');
  return `<div class="summary small" style="margin-top:-4px">
    ${row('live', '🐔', 'Live', `${lb} bird${lb === 1 ? '' : 's'}${lb && lv ? ' · ' + kgs(round(lv / lb, 2)) + ' each' : ''}${lv ? ' · ' + money(round(sum('live', 'amount') / lv)) + '/kg' : ''}`)}
    ${row('meat', '🔪', 'Meat', `${st.cutBirds || 0} cut → ${kgs(round(st.cutKg || 0, 1))} meat${mt ? ' · ' + money(round(sum('meat', 'amount') / mt)) + '/kg' : ''}${st.meatStock ? ' · ' + kgs(st.meatStock) + ' on hand' : ''}`)}
    ${sum('parts', 'amount') || sum('parts', 'kg') ? row('parts', '🍗', 'Khutta-tauko', kgs(sum('parts', 'kg'))) : ''}
    ${row('', '💰', 'All sales', lv && mt ? `kg = ${kgs(round(lv, 1))} live + ${kgs(round(mt, 1))} meat` : '')}</div>`;
}
// "Everything spent": the totals first — chicks, grain (and each size B0 / B1 / B2: bora + Rs), medicine, other
function lotSpentSplitHtml(l, base, grade, cost) {
  const st = computeStats()[l.id]; if (!st) return '';
  const recs = Object.values(db.records).filter(r => !hidden(r) && r.lotId === l.id);
  const of = k => recs.filter(ENTRY_VIEWS[k].f);
  const grain = of('feed'), med = of('med'), other = of('other'), restocks = recs.filter(r => r.kind === 'event' && r.type === 'restock');
  const total = list => list.reduce((a, r) => a + cost(r), 0), kgOf = list => list.reduce((a, r) => a + stockQty('feed', r), 0);
  const bora = kg => `${nfmt(round(kg / bagKg(), 2))} bora`;
  const grades = [...new Set(grain.map(r => r.grade || 'Other'))].sort();
  const free = st.free || 0, first = st.chicks - lotMix(l).reduce((a, m) => a + (Number(m.free) || 0), 0);
  const row = (key, icon, label, n, extra, amount, cls) => `<button class="line splitrow ${cls || ''} ${key === (grade ? base + ':' + grade : base) ? 'on' : ''}" data-act="lotEntries" data-id="${l.id}" data-v="${key}">
    <span>${icon} <b>${label}</b>${n != null ? ` <span class="muted">(${n})</span>` : ''}${extra ? `<br><span class="small muted">${extra}</span>` : ''}</span>
    <b style="text-align:right;color:var(--red)">${money(amount)}</b></button>`;
  return `<div class="summary small" style="margin-top:-4px">
    ${row('chicks', '🐣', 'Chicks', null, `${first} first${st.restock ? ' + ' + st.restock + ' added' : ''}${free ? ' + 🎁 ' + free + ' free' : ''} = ${st.chicks + st.restock} chicks`, st.costChicks)}
    ${grain.length ? row('feed', '🌾', 'Grain', grain.length, `${bora(kgOf(grain))} · ${nfmt(round(kgOf(grain), 1))} kg`, total(grain)) : ''}
    ${grades.length > 1 || (grades.length === 1 && grades[0] !== 'Other') ? grades.map(g => { const gl = grain.filter(r => (r.grade || 'Other') === g); return row('feed:' + g, '', g === 'Other' ? 'No size' : g, gl.length, bora(kgOf(gl)), total(gl), 'gsub'); }).join('') : ''}
    ${med.length ? row('med', '💊', 'Medicine', med.length, '', total(med)) : ''}
    ${other.length ? row('other', '🧾', 'Other', other.length, '', total(other)) : ''}
    ${row('buy', '🛒', 'All spent', null, '', st.expenses)}</div>`;
}
function openLotEntries(lotId, key) {
  const l = lotById(lotId);
  if (!l) return;
  const [base, grade] = key.split(':');
  const v = ENTRY_VIEWS[base] || ENTRY_VIEWS.sales;
  const list = Object.values(db.records).filter(r => !hidden(r) && r.lotId === lotId && v.f(r) && (!grade || (r.grade || 'Other') === grade))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
  const inv = computeInventory();
  const cost = r => r.kind === 'event' && USAGE_TYPES.includes(r.type) ? usageCost(r, inv) : Number(r.amount) || 0;
  const firstChicks = base === 'buy' ? Number(l.chickCost) || 0 : 0;
  const amt = base === 'cut' ? 0 : list.reduce((a, r) => a + cost(r), 0) + firstChicks;   // cut view: birds + meat from them, not sale money
  const kg = base === 'cut' ? round(list.reduce((a, r) => a + (Number(r.kind === 'sale' ? r.cutKg : r.qty) || 0), 0), 2) : list.reduce((a, r) => a + (r.kind === 'sale' ? (r.type === 'parts' && base !== 'parts' ? 0 : Number(r.kg) || 0) : (r.category === 'feed' || r.type === 'feed') ? stockQty('feed', r) : 0), 0);
  const birds = list.reduce((a, r) => a + (Number(r.count) || Number(r.birds) || 0), 0);
  const extra = base === 'chicks' ? `<div class="line"><span>First chicks (${fmtDate(l.startDate, true)})</span><b>${l.chicks}${lotMix(l).reduce((a, m) => a + (Number(m.free) || 0), 0) ? ' + 🎁' + lotMix(l).reduce((a, m) => a + (Number(m.free) || 0), 0) + ' free' : ''} · ${money(l.chickCost || 0)} <button class="btn sm ghost" data-act="editLot" data-id="${l.id}">✎</button></b></div>` : '';
  openSheet(`<button class="btn sm ghost" data-act="openLot" data-id="${l.id}">‹ ${esc(l.name)}</button>
    <h2>${v.title}${grade ? ' · ' + esc(grade) : ''}</h2>
    <div class="summary small">${extra}
      <div class="line"><span>${list.length} entr${list.length === 1 ? 'y' : 'ies'}</span><b>${amt ? money(amt) : ''}${kg && base !== 'dead' ? (amt ? ' · ' : '') + (base === 'feed' ? nfmt(round(kg / bagKg(), 2)) + ' bora (' + nfmt(round(kg, 1)) + ' kg)' : kgs(kg)) : ''}${birds && ['dead', 'cut', 'live', 'chicks'].includes(base) ? ' · ' + birds + ' bird' + (birds === 1 ? '' : 's') : ''}</b></div></div>
    ${['sales', 'live', 'meat', 'parts'].includes(base) ? lotSalesSplitHtml(l, base) : ''}
    ${['buy', 'feed', 'med', 'other'].includes(base) ? lotSpentSplitHtml(l, base, grade, cost) : ''}
    <p class="small muted">✎ edits an entry, 🗑 deletes a mistake. Every change is logged.</p>
    ${list.length ? list.map(r => `<div class="erow">${itemHtml(r, cost(r))}
      <div class="eacts"><button class="eb" data-act="editRec" data-id="${r.id}" aria-label="Edit">✎</button>
        <button class="eb del" data-act="deleteEntry" data-id="${r.id}" data-lot="${lotId}" data-v="${key}" aria-label="Delete">🗑</button></div></div>`).join('') : '<p class="muted">Nothing here yet.</p>'}
    <div style="height:10px"></div><button class="btn big primary" data-act="closeSheet">Close</button>`);
}
function recentRecords(n) {   // newest ENTERED first, even when the entry is for an older date
  return Object.values(db.records).filter(r => !hidden(r) && ['sale', 'event', 'grainsale', 'purchase'].includes(r.kind))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, n);
}
function itemHtml(r, cost) {
  if (r.kind === 'sale') {
    return `<button class="item ei" data-act="editRec" data-id="${r.id}">
      <div class="ic ${r.type}">${r.type === 'live' ? '🐔' : r.type === 'parts' ? '🍗' : '🔪'}</div>
      <div class="mid"><div class="t">${r.flag ? '<span class="flagmark">⚑</span> ' : ''}${kgs(r.kg)} ${SALE_LABEL[r.type] || r.type}${r.type === 'parts' ? '' : ' · ' + esc(breedName(r.breed || lotBreed(lotById(r.lotId))))}</div>
      <div class="s">${fmtDate(r.date)} · ${esc(lotName(r.lotId))} · ${money(r.rate)}/kg${r.birds ? (r.type === 'meat' ? ' · ✂️ ' + r.birds + ' cut' : ' · ' + r.birds + ' bird' + (Number(r.birds) === 1 ? '' : 's')) : ''}${r.invoice ? ' · Inv ' + esc(r.invoice) : ''}</div><div class="s w">${whoWhen(r)}</div></div>
      <div class="amt">${money(r.amount)}</div></button>`;
  }
  if (r.kind === 'grainsale') {
    return `<button class="item ei" data-act="editRec" data-id="${r.id}">
      <div class="ic" style="background:var(--amber-l)">🌾</div>
      <div class="mid"><div class="t">${r.flag ? '<span class="flagmark">⚑</span> ' : ''}Sold grain ${esc(r.grade)} · ${nfmt(r.qty)} ${r.unit === 'kg' ? 'kg' : 'bora'}</div>
      <div class="s">${fmtDate(r.date)}${daysAgo(r.date)} · ${money(r.rate)}/${r.unit === 'kg' ? 'kg' : 'bora'}${r.note ? ' · ' + esc(r.note) : ''}</div><div class="s w">${whoWhen(r)}</div></div>
      <div class="amt" style="color:var(--green)">${money(r.amount)}</div></button>`;
  }
  if (r.kind === 'purchase') {
    const c = PURCHASE_CATS[r.category] || PURCHASE_CATS.other;
    return `<button class="item ei" data-act="editRec" data-id="${r.id}">
      <div class="ic" style="background:var(--blue-l)">🛒</div>
      <div class="mid"><div class="t">${r.flag ? '<span class="flagmark">⚑</span> ' : ''}${c.icon} ${esc(purchaseTitle(r))}</div>
      <div class="s">${fmtDate(r.date)}${daysAgo(r.date)} · bought${r.supplier ? ' from ' + esc(r.supplier) : ''}${r.lotId ? ' · for ' + esc(lotName(r.lotId)) : ''}</div><div class="s w">${whoWhen(r)}</div></div>
      <div class="amt" style="color:var(--red)">−${money(r.amount)}</div></button>`;
  }
  const t = EVENT_TYPES[r.type] || { icon: '•' };
  return `<button class="item ei" data-act="editRec" data-id="${r.id}">
    <div class="ic">${t.icon}</div>
    <div class="mid"><div class="t">${esc(eventTitle(r))}${r.item ? ' · ' + esc(r.item) : ''}</div>
    <div class="s">${fmtDate(r.date)}${daysAgo(r.date)} · ${esc(lotName(r.lotId))}${r.note ? ' · ' + esc(r.note).slice(0, 60) : ''}</div><div class="s w">${whoWhen(r)}</div>
    ${bigFeedQty(r.qty, r.unit, r.type) ? `<div class="small" style="color:var(--red);font-weight:800">⚠️ ${nfmt(r.qty)} bora? Tap to fix — the amount may be in the bora box</div>` : ''}</div>
    <div class="amt">${r.amount ? money(r.amount) : cost ? '≈ ' + money(Math.round(cost)) + '<small>from stock</small>' : ''}</div></button>`;
}


// ---------- SELL ----------
function newSellDraft(keep) {
  const act = activeLots();
  return { type: (keep && keep.type) || getSet('defaultType') || 'meat', lotId: keep && keep.lotId && lotById(keep.lotId) ? keep.lotId : (act.length === 1 ? act[0].id : ''),
    date: (keep && keep.date) || today(), kg: '', birds: '', rate: '', amount: '', amountManual: false, invoice: '', flag: false, note: '' };
}

function goSell(sale) {
  if (sale) {
    sellDraft = Object.assign({}, sale, { kg: sale.kg || '', birds: sale.birds != null ? sale.birds : '', birdsManual: true, rate: sale.rate != null ? sale.rate : '', amount: sale.amount != null ? sale.amount : '', amountManual: true });
    if (!sale.id) sellDraft.amountManual = false;
  }
  closeSheet();
  go('sell');
}
function sellCalc(d) {
  const lot = lotById(d.lotId);
  const breed = lot ? recBreed({ breed: d.breed }, lot) : (d.breed || 'broiler');
  const def = priceFor(d.type, breed);
  const rate = num(d.rate) != null ? num(d.rate) : def;
  const kg = num(d.kg) || 0;
  const amount = d.amountManual && num(d.amount) != null ? num(d.amount) : round(kg * rate, 2);
  return { def, rate, kg, amount, breed };
}

function renderSell() {
  if (!sellDraft) sellDraft = newSellDraft();
  const d = sellDraft, c = sellCalc(d);
  const allLots = d.id ? lots() : activeLots();
  $('#v-sell').innerHTML = `
    <h2>${d.id ? 'Edit sale' : 'New sale'}</h2>
    <div class="card" id="sellForm">
      <div class="field"><label>What did you sell?</label>
        <div class="chips"><button class="chip live ${d.type === 'live' ? 'on' : ''}" data-act="sellType" data-v="live">🐔 Live chicken</button>
        <button class="chip meat ${d.type === 'meat' ? 'on' : ''}" data-act="sellType" data-v="meat">🔪 Cut meat</button>
        <button class="chip ${d.type === 'parts' ? 'on' : ''}" data-act="sellType" data-v="parts">🍗 Khutta-tauko</button>
        <button class="chip ${d.type === 'grain' ? 'on' : ''}" data-act="sellType" data-v="grain">🌾 Grain</button></div></div>
      ${d.type === 'grain' ? grainSellFields(d) : `
      <div class="field"><label>From which lot?</label>
        ${allLots.length ? `<div class="choice">${allLots.map(l => `<button class="chip ${d.lotId === l.id ? 'on' : ''}" style="text-align:left" data-act="sellLotPick" data-id="${l.id}">${esc(l.name)} <span style="font-weight:600;opacity:.75">· ${esc(mixLabel(l))}</span></button>`).join('')}</div>`
          : `<button class="btn primary" data-act="newLot">+ Add a lot first</button>`}</div>
      ${lotById(d.lotId) && lotBreeds(lotById(d.lotId)).length > 1 ? `<div class="field"><label>Which chicken type?</label><div class="chips">${lotBreeds(lotById(d.lotId)).map(b => `<button class="chip ${c.breed === b ? 'on' : ''}" data-act="sellBreed" data-v="${b}">${esc(breedName(b))} <span style="opacity:.7">· ${lotStats(d.lotId).byBreed[b].remaining} left</span></button>`).join('')}</div></div>` : ''}
      <div class="field"><label>Weight (kg)</label><input data-f="kg" type="number" inputmode="decimal" step="any" value="${esc(d.kg)}" placeholder="0"></div>
      ${d.type === 'parts' ? '' : `<div class="field"><label>${d.type === 'live' ? '🐔 Birds sold' : '🔪 Chickens cut now for this sale'}</label>
        <div class="row" style="gap:8px"><button class="btn ghost" data-act="sellBirdsStep" data-d="-1">−</button>
          <input data-f="birds" type="number" inputmode="numeric" value="${esc(d.birds == null ? '' : d.birds)}" placeholder="0" style="text-align:center">
          <button class="btn ghost" data-act="sellBirdsStep" data-d="1">+</button></div>
        ${d.type === 'meat' ? `<div class="chips" style="margin-top:8px">${[0, 1, 2, 3, 4].map(n => `<button class="chip sm ${String(d.birds) === String(n) ? 'on' : ''}" data-act="sellBirdsSet" data-n="${n}">${n}</button>`).join('')}</div>` : ''}
        <div class="hint" id="sellBirdsHint">${esc(sellBirdsHint(d))}</div></div>`}
      <div class="field"><label>Rate Rs/kg</label><input data-f="rate" type="number" inputmode="decimal" step="any" value="${esc(d.rate)}" placeholder="${c.def || 'price'}">
        <div class="hint">${d.type === 'parts' ? 'Khutta-tauko' : esc(breedName(c.breed)) + ' ' + d.type} default: ${c.def ? money(c.def) : 'not set'}${d.amountManual && !num(d.kg) ? ' · kg will be worked out from the amount' : ''}</div></div>
      <div class="totalbox"><span><b style="font-size:15px">TOTAL</b><br><span class="small" id="sellCalcTxt">${d.amountManual ? 'entered by you' : kgs(c.kg) + ' × ' + money(c.rate)}</span></span><b id="sellTotal">${money(c.amount)}</b></div>
      <div class="field"><label>Total received (change only if different)</label><input data-f="amount" ${calcAttrs(d.type === 'grain' ? '#sellForm [data-f=qty]' : '#sellForm [data-f=kg]', '#sellForm [data-f=rate]')} value="${d.amountManual ? esc(d.amount) : ''}" placeholder="${round(c.amount)}"></div>
      <div class="field"><label>Date (नेपाली)</label>${bsDateHtml('sell', d.date)}</div>`}
      <div class="field"><label>Invoice no. <span class="muted">(optional)</span></label><input data-f="invoice" value="${esc(d.invoice || '')}" placeholder="—" autocomplete="off"></div>
      <div class="field"><label>Note / customer <span class="muted">(optional)</span></label><input data-f="note" value="${esc(d.note || '')}" placeholder="—" autocomplete="off"></div>
      <label class="switch"><span><b>⚑ Flag this sale</b><br><span class="small muted">Credit / unpaid / check later</span></span><input type="checkbox" data-f="flag" ${d.flag ? 'checked' : ''}></label>
      <div style="height:12px"></div>
      <button class="btn big green" data-act="saveSale">✔ ${d.id ? 'Update sale' : 'Save sale'}</button>
      ${d.id ? `<div style="height:10px"></div><div class="btnrow"><button class="btn ghost" data-act="cancelEditSale">Cancel</button><button class="btn redl" data-act="deleteRec" data-id="${d.id}">🗑 Delete</button></div>${historyHtml(d.id)}` : ''}
    </div>
    <p class="muted small" style="text-align:center">Or tap 🎤 and say “sold 2 kg meat”</p>`;
}

function sellDraftSale(d) {
  const c = sellCalc(d);
  return { lotId: d.lotId, breed: c.breed, type: d.type, kg: c.kg, date: d.date || today(), id: d.id };
}
function sellBirdsHint(d) {
  if (!d.lotId || !num(d.kg)) return d.type === 'live' ? 'Enter the weight — the app fills in the birds' : 'Birds cut: type only if you cut chickens for this sale';
  const e = saleBirdEstimate(sellDraftSale(d));
  const left = lotStats(d.lotId).byBreed[sellCalc(d).breed];
  return (d.birdsManual || d.type !== 'live' ? '' : 'Estimated — change if different. ') + e.note + (left ? ` · left now: ${left.remaining}` : '');
}
function sellAutoBirds(d) {
  if (d.birdsManual || !d.lotId) return;
  d.birds = num(d.kg) ? saleBirdEstimate(sellDraftSale(d)).birds : '';
  const el = $('#sellForm [data-f=birds]'); if (el) el.value = d.birds;
  $$('#sellForm [data-act=sellBirdsSet]').forEach(c => c.classList.toggle('on', String(d.birds) === c.dataset.n));
}
function sellInput(el) {
  const f = el.dataset.f, d = sellDraft;
  if (f === 'flag') d.flag = el.checked;
  else if (f === 'amount') { d.amount = el.value; d.amountManual = el.value !== ''; }
  else d[f] = el.value;
  if (d.type === 'grain') {
    if (f === 'unit') { d.rate = ''; renderSell(); return; }
    const g = grainCalc(d), tot = $('#sellTotal'), txt = $('#sellCalcTxt');
    if (tot) tot.textContent = money(g.amount);
    if (txt) txt.textContent = d.amountManual ? 'entered by you' : `${nfmt(g.qty)} × ${money(g.rate)}`;
    return;
  }
  if (f === 'birds') d.birdsManual = el.value !== '';
  if (f === 'kg' || f === 'date') sellAutoBirds(d);
  const h = $('#sellBirdsHint'); if (h) h.textContent = sellBirdsHint(d);
  const c = sellCalc(d);
  const tot = $('#sellTotal'), txt = $('#sellCalcTxt');
  if (tot) tot.textContent = money(c.amount);
  if (txt) txt.textContent = d.amountManual ? 'entered by you' : `${kgs(c.kg)} × ${money(c.rate)}`;
  const amt = $('#sellForm [data-f=amount]');
  if (amt && !d.amountManual) amt.placeholder = round(c.amount);
}
// ---- selling grain from the Sell page
function grainCalc(d) {
  const unit = d.unit || 'bags', qty = num(d.qty) || 0;
  const rate = num(d.rate) != null ? num(d.rate) : (d.grade ? feedRateFor(d.grade, 'sell', unit) : 0);
  const amount = d.amountManual && num(d.amount) != null ? num(d.amount) : round(qty * rate, 2);
  return { unit, qty, rate, amount };
}
function grainSellFields(d) {
  const c = grainCalc(d), inv = computeInventory(), si = d.grade ? inv[stockKey('feed', d)] : null;
  return `<div class="field"><label>Grain size</label><div class="chips">${FEED_GRADES.map(g => `<button class="chip ${d.grade === g ? 'on' : ''}" data-act="sellGrade" data-v="${g}">🌾 ${g}</button>`).join('')}</div>
      ${si && si.boughtAll ? `<div class="hint">In stock: ${fmtStockQty(si)}</div>` : ''}</div>
    <div class="grid2">
      <div class="field"><label>Quantity</label><input data-f="qty" type="number" inputmode="decimal" step="any" value="${esc(d.qty == null ? '' : d.qty)}" placeholder="0"></div>
      <div class="field"><label>Unit</label><select data-f="unit"><option value="bags" ${c.unit === 'bags' ? 'selected' : ''}>bora</option><option value="kg" ${c.unit === 'kg' ? 'selected' : ''}>kg</option></select></div>
    </div>
    <div class="field"><label>Rate Rs per ${c.unit === 'kg' ? 'kg' : 'bora'}</label><input data-f="rate" type="number" inputmode="decimal" step="any" value="${esc(d.rate == null ? '' : d.rate)}" placeholder="${c.rate || 'rate'}">
      <div class="hint">${d.grade ? `Saved ${d.grade} selling rate: ${feedRates()[d.grade].sell ? money(feedRates()[d.grade].sell) + ' / bora (' + money(feedRates()[d.grade].sell / bagKg()) + '/kg)' : 'not set'}` : 'Pick the grain size'}</div></div>
    <div class="totalbox"><span><b style="font-size:15px">TOTAL</b><br><span class="small" id="sellCalcTxt">${nfmt(c.qty)} × ${money(c.rate)}</span></span><b id="sellTotal">${money(c.amount)}</b></div>
    <div class="field"><label>Total received (change only if different)</label><input data-f="amount" ${calcAttrs(d.type === 'grain' ? '#sellForm [data-f=qty]' : '#sellForm [data-f=kg]', '#sellForm [data-f=rate]')} value="${d.amountManual ? esc(d.amount) : ''}" placeholder="${round(c.amount)}"></div>
    <div class="field"><label>Date (नेपाली)</label>${bsDateHtml('sell', d.date)}</div>`;
}
function saveGrainSaleForm() {
  const d = sellDraft, c = grainCalc(d);
  if (!d.grade) { toast('Pick the grain size'); return; }
  if (!c.qty) { toast('Enter the quantity'); return; }
  if (!c.amount) { toast('Enter the rate or total'); return; }
  const rec = { kind: 'grainsale', date: d.date || today(), grade: d.grade, qty: c.qty, unit: c.unit, rate: c.qty ? round(c.amount / c.qty, 2) : c.rate, amount: c.amount,
    customer: '', invoice: (d.invoice || '').trim(), flag: !!d.flag, note: (d.note || '').trim() };
  const editing = d.id && db.records[d.id] && db.records[d.id].kind === 'grainsale';
  if (editing) { rec.id = d.id; rec.createdAt = db.records[d.id].createdAt; }
  put(rec);
  const sl = stockLeftNote('feed', rec);
  toast(`${editing ? 'Updated' : 'Saved'} ✓ sold ${rec.grade} ${nfmt(rec.qty)} ${rec.unit === 'kg' ? 'kg' : 'bora'} · ${money(rec.amount)}. ${sl.text}`, editing ? null : rec.id);
  if (num(d.rate) != null || d.amountManual) askFeedRate(rec.grade, 'sell', perBag(rec.rate, rec.unit), false, () => {});
  sellDraft = Object.assign(newSellDraft(d), { type: 'grain', grade: d.grade, unit: c.unit });
  render();
  if (editing) go('records');
}
function saveSaleForm() {
  if (sellDraft.type === 'grain') return saveGrainSaleForm();
  const d = sellDraft, c = sellCalc(d);
  if (!d.lotId) { toast('Pick a lot first'); return; }
  if (!c.kg && !c.amount) { toast('Enter the weight (kg) or the amount'); return; }
  if (!c.rate && !c.amount) { toast('Enter the rate'); return; }
  const rate = c.kg ? (d.amountManual && num(d.rate) == null ? round(c.amount / c.kg, 2) : c.rate) : c.rate;
  if (!c.kg && c.amount && c.rate) { c.kg = round(c.amount / c.rate, 2); if (d.type === 'live' && !d.birdsManual) d.birds = saleBirdEstimate({ lotId: d.lotId, breed: c.breed, type: 'live', kg: c.kg, date: d.date || today() }).birds; }
  if (d.type === 'parts') d.birds = 0;
  if (d.type === 'live' && !(num(d.birds) > 0)) { toast('How many birds were sold? Enter at least 1'); return; }
  const sale = { kind: 'sale', date: d.date || today(), lotId: d.lotId, breed: c.breed, type: d.type, kg: c.kg, birds: num(d.birds) ? Math.round(num(d.birds)) : 0,
    rate, amount: c.amount, invoice: (d.invoice || '').trim(), flag: !!d.flag, note: (d.note || '').trim() };
  if (d.id) { const old = db.records[d.id]; Object.assign(sale, { id: d.id, createdAt: old && old.createdAt, heard: old && old.heard }); }
  const told = num(d.rate) != null || d.amountManual;
  const editing = !!d.id;
  sellDraft = newSellDraft(d);
  saveSale(sale, told, false);
  if (editing) go('records'); else renderSell();
}

// ---------- process entry form ----------
function openEventForm(ev) {
  const act = activeLots();
  eventDraft = Object.assign({ kind: 'event', type: 'dead', date: today(), lotId: act.length === 1 ? act[0].id : '', count: '', qty: '', unit: '', amount: '', note: '', grade: '' }, ev || {});
  if (!eventDraft.unit) eventDraft.unit = PURCHASE_CATS[eventDraft.type] ? PURCHASE_CATS[eventDraft.type].units[0] : 'kg';
  renderEventForm();
}

function renderEventForm() {
  const e = eventDraft, t = EVENT_TYPES[e.type];
  const types = e.id && !USER_EVENT_TYPES.includes(e.type) ? USER_EVENT_TYPES.concat([e.type]) : USER_EVENT_TYPES;
  const lotList = e.id ? lots() : activeLots();
  openSheet(`<h2>${e.id ? 'Edit' : 'Add'} process entry</h2>
    <div id="evForm">
    <div class="field"><label>Type</label><div class="chips">${types.map(k => `<button class="chip ${e.type === k ? 'on' : ''}" data-act="evType" data-v="${k}">${EVENT_TYPES[k].icon} ${EVENT_TYPES[k].label}</button>`).join('')}</div></div>
    <div class="field"><label>Lot</label><div class="choice">${lotList.map(l => `<button class="chip ${e.lotId === l.id ? 'on' : ''}" style="text-align:left" data-act="evLot" data-id="${l.id}">${esc(l.name)} <span style="font-weight:600;opacity:.75">· ${esc(breedName(l.breed))}</span></button>`).join('') || '<span class="muted">Add a lot first</span>'}</div></div>
    ${BIRD_TYPES.includes(e.type) && lotById(e.lotId) && (e.type === 'restock' || lotBreeds(lotById(e.lotId)).length > 1) ? `<div class="field"><label>Chicken type</label><div class="chips">${(e.type === 'restock' ? breeds().map(x => x.id) : lotBreeds(lotById(e.lotId))).map(bb => `<button class="chip ${recBreed(e, lotById(e.lotId)) === bb ? 'on' : ''}" data-act="evBreed" data-v="${bb}">${esc(breedName(bb))}</button>`).join('')}</div></div>` : ''}
    ${t.grade ? `<div class="field"><label>Feed grain size</label><div class="chips">${FEED_GRADES.concat(['']).map(g => `<button class="chip ${(e.grade || '') === g ? 'on' : ''}" data-act="evGrade" data-v="${g}">${g || 'Other'}</button>`).join('')}</div></div>` : ''}
    ${t.count ? `<div class="field"><label>${e.type === 'restock' ? 'How many chicks added?' : e.type === 'dead' ? 'How many dead?' : e.type === 'cut' ? 'How many birds cut?' : e.type === 'adjust' ? 'Change (+/-)' : 'Birds'}</label><input data-ef="count" type="number" inputmode="numeric" value="${esc(e.count != null ? e.count : '')}" placeholder="0"></div>` : ''}
    ${e.type === 'restock' ? `<div class="grid2"><div class="field"><label>🎁 Free chicks</label><input data-ef="free" type="number" inputmode="numeric" value="${esc(e.free || '')}" placeholder="0"></div>
      <div class="field"><label>Rs per chick</label><input data-ef="rate" type="number" inputmode="decimal" step="any" value="${esc(e.rate || '')}" placeholder="Rs"></div></div>` : ''}
    ${t.item ? `<div class="field"><label>${t.label} name</label><input data-ef="item" list="itemList" value="${esc(e.item || '')}" placeholder="e.g. Amprolium" autocomplete="off">
      <datalist id="itemList">${knownItems(e.type).map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>` : ''}
    ${t.qty ? `<div class="grid2"><div class="field"><label>${e.type === 'weight' ? 'Avg weight' : e.type === 'cut' ? 'Meat weight' : 'Quantity used'}</label><input data-ef="qty" type="number" inputmode="decimal" step="any" value="${esc(e.qty != null ? e.qty : '')}" placeholder="0"></div>
      <div class="field"><label>Unit</label>${PURCHASE_CATS[e.type] ? `<select data-ef="unit">${PURCHASE_CATS[e.type].units.map(u => `<option value="${u}" ${e.unit === u ? 'selected' : ''}>${u === 'bags' ? 'bora (bag)' : u}</option>`).join('')}</select>` : '<input value="kg" disabled>'}</div></div>` : ''}
    ${t.amount ? `<div class="field"><label>Cost Rs <span class="muted">(${USAGE_TYPES.includes(e.type) ? 'leave empty if bought in the app' : 'optional'})</span></label><input data-ef="amount" ${calcAttrs('#evForm [data-ef=qty]')} value="${esc(e.amount != null ? e.amount : '')}" placeholder="0"></div>` : ''}
    <div class="field"><label>Date (नेपाली)</label>${bsDateHtml('ev', e.date)}</div>
    <div class="field"><label>Note <span class="muted">(optional)</span></label><textarea data-ef="note" placeholder="—">${esc(e.note || '')}</textarea></div>
    <button class="btn big green" data-act="saveEvent">✔ ${e.id ? 'Update' : 'Save'}</button>
    ${e.id ? `<div style="height:10px"></div><button class="btn big redl" data-act="deleteRec" data-id="${e.id}">🗑 Delete entry</button>${historyHtml(e.id)}` : ''}
    </div>`);
}

function readEventForm() { $$('#evForm [data-ef]').forEach(el => { eventDraft[el.dataset.ef] = el.value; }); }

// a feed entry of hundreds of bora is almost always a rupee amount typed into the quantity box
const bigFeedQty = (qty, unit, type) => (type == null || type === 'feed') && (unit || 'bags') === 'bags' && Number(qty) > 50;
function askBigFeedQty(q, fixRs, keep, back) {
  ask({ title: `${nfmt(q)} bora of grain?`, sub: `That is ${nfmt(q * bagKg())} kg. Did you mean Rs ${nfmt(q)}?`,
    buttons: [{ label: `Rs ${nfmt(q)} for 1 bora`, value: 'rs', cls: 'green' }, { label: `Yes, ${nfmt(q)} bora`, value: 'keep' }, { label: '✎ Fix it', value: 'back' }],
    onAnswer: a => a === 'rs' ? fixRs() : a === 'keep' ? keep() : back(), onCancel: back });
}
function saveEventForm(okBig) {
  readEventForm();
  const e = eventDraft, t = EVENT_TYPES[e.type];
  if (!e.lotId) { toast('Pick a lot'); return; }
  if (!okBig && e.type === 'feed' && bigFeedQty(num(e.qty), e.unit) && num(e.amount) == null) {
    const q = num(e.qty), reopen = () => renderEventForm();
    askBigFeedQty(q, () => { eventDraft.qty = '1'; eventDraft.amount = String(q); reopen(); setTimeout(() => saveEventForm(true), 50); }, () => { reopen(); setTimeout(() => saveEventForm(true), 50); }, reopen);
    return;
  }
  const rec = { kind: 'event', type: e.type, date: e.date || today(), lotId: e.lotId, count: t.count ? (num(e.count) != null ? Math.round(num(e.count)) : null) : null,
    qty: t.qty ? num(e.qty) : null, unit: t.qty ? (e.type === 'feed' ? e.unit || 'bags' : 'kg') : '', amount: t.amount ? num(e.amount) : null, note: (e.note || '').trim() };
  if (t.grade) rec.grade = e.grade || '';
  if (BIRD_TYPES.includes(e.type)) rec.breed = e.type === 'restock' ? (e.breed || lotBreeds(lotById(e.lotId))[0]) : recBreed(e, lotById(e.lotId));
  if (e.type === 'cut' && rec.count && !rec.qty) { rec.qty = round(rec.count * estBirdKg(lotById(e.lotId), rec.breed, rec.date).kg * dressYield(), 2); rec.qtyEst = true; }
  if (t.item) rec.item = (e.item || '').trim();
  if (PURCHASE_CATS[e.type] && t.qty) rec.unit = e.unit || PURCHASE_CATS[e.type].units[0];
  if ((e.type === 'dead' || e.type === 'cut') && !rec.count) { toast('Enter how many birds'); return; }
  if (e.id) { rec.id = e.id; rec.createdAt = e.createdAt; }
  if (rec.type === 'restock') { const f = Math.round(num(e.free) || 0), rt = num(e.rate); if (f) rec.free = f; if (rt) { rec.rate = rt; if (rec.amount == null && rec.count) rec.amount = round(rec.count * rt, 2); } if (!rec.count && !rec.free) { toast('Enter how many chicks'); return; } addRestock(rec); } else put(rec);
  closeSheet(); render();
  const lot = lotById(rec.lotId);
  toast(`Saved ✓ ${lot.name}: ${eventTitle(rec)}${['dead', 'cut'].includes(rec.type) ? '. ' + lowNote(lot).text : ''}`, e.id ? null : rec.id);
}

// ---------- lots ----------
function renderLots() {
  const st = computeStats();
  const act = currentLotsFirst(activeLots()), closed = lots().filter(l => l.closed);
  $('#repBody').innerHTML = `
    <button class="btn big primary" data-act="newLot" style="margin-top:6px">+ Add new lot</button>
    <h2>Active lots</h2>
    ${act.length ? act.map(l => lotCard(l, st[l.id])).join('') : '<p class="muted">No active lots.</p>'}
    ${closed.length ? `<h2>Closed lots</h2>${closed.map(l => lotCard(l, st[l.id])).join('')}` : ''}
    <div style="height:12px"></div>
    <button class="btn big ghost" data-act="openArchive">🗄 Archive${archivedLots().length ? ' (' + archivedLots().length + ')' : ''} — restore deleted lots</button>`;
}
let lotHistTab = 'sales';
function openLot(id, tab) {
  const l = lotById(id);
  if (!l) return;
  if (tab) lotHistTab = tab;
  const s = lotStats(id);
  const recs = Object.values(db.records).filter(r => !r.deleted && r.lotId === id && (r.kind === 'sale' || r.kind === 'event' || r.kind === 'purchase'))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
  const groups = { sales: recs.filter(r => r.kind === 'sale'), buy: recs.filter(r => r.kind === 'purchase' || (r.kind === 'event' && r.type === 'restock')),
    process: recs.filter(r => r.kind === 'event' && r.type !== 'restock'), all: recs };
  const shown = groups[lotHistTab] || recs;
  const sumAmt = list => list.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const feed = Object.keys(s.feedByGrade).sort();
  openSheet(`
    <div class="row between" style="align-items:flex-start"><div style="min-width:0"><div class="lotname">${esc(l.name)}</div>
      <div style="margin:4px 0">${lotVoiceNo(l) ? `<span class="pill blue">Lot ${lotVoiceNo(l)}</span> ` : ''}${lotBreeds(l).map(b => `<span class="pill purple">${esc(breedName(b))}</span>`).join(' ')}${l.closed ? ' <span class="pill red">Closed</span>' : ''}</div>
      <div class="muted small">Day ${s.age} · ${fmtDate(l.startDate, true)}${l.closed ? ' → ' + fmtDate(l.closedDate, true) : ''}</div></div>
      <div class="remain"><div class="huge">${s.remaining}</div><div class="label">left</div></div></div>
    <div class="grid3" style="margin:14px 0">
      <div class="stat"><b>${s.totalIn}</b><span>Chicks in</span></div>
      <div class="stat"><b>${s.dead}</b><span>Dead ${round(s.mortality, 1)}%</span></div>
      <div class="stat"><b>${s.soldBirds}</b><span>Sold live</span></div>
      <div class="stat"><b>${s.cutBirds}</b><span>Cut</span></div>
      <div class="stat"><b>${nfmt(s.liveKg)}</b><span>Live kg</span></div>
      <div class="stat"><b>${nfmt(s.meatKg)}</b><span>Meat kg</span></div>
      <div class="stat"><b style="font-size:17px">${rs(s.revenue)}</b><span>Sales Rs</span></div>
      <div class="stat"><b style="font-size:17px">${rs(s.expenses)}</b><span>Costs Rs</span></div>
      <div class="stat"><b style="font-size:17px;color:${s.profit >= 0 ? 'var(--green)' : 'var(--red)'}">${s.profit < 0 ? '−' : ''}${rs(Math.abs(s.profit))}</b><span>${s.profit >= 0 ? 'Profit' : 'Loss'}</span></div>
    </div>
    <div class="summary small">
      <div class="line"><span><b>Chickens by type</b></span><b>in · dead · sold · cut · <span style="color:var(--green)">left</span></b></div>
      ${Object.keys(s.byBreed).map(b => { const x = s.byBreed[b]; return `<div class="line"><span>${esc(breedName(b))}<br><span class="muted">≈ ${nfmt(estBirdKg(l, b, today()).kg)} kg/bird${x.meatStock ? ' · meat in stock ' + kgs(x.meatStock) : ''}</span></span><b>${x.totalIn} · ${x.dead} · ${x.soldBirds} · ${x.cutBirds} · <span style="color:var(--green);font-size:18px">${x.remaining}</span></b></div>`; }).join('')}
    </div>
    <div class="summary small">
      <div class="line"><span><b>Costs</b></span><b>${money(s.expenses)}</b></div>
      <div class="line"><span>🐣 Chicks</span><b>${money(s.costChicks)}</b></div>
      <div class="line"><span>🌾 Feed</span><b>${money(s.costFeed)}</b></div>
      <div class="line"><span>💊 Medicine / vitamin / vaccine</span><b>${money(s.costMed)}</b></div>
      <div class="line"><span>🧾 Other</span><b>${money(s.costOther)}</b></div>
      ${s.birdsOut ? `<div class="line"><span>Profit per bird sold</span><b>${money(s.profitPerBird)}</b></div>` : ''}
      ${s.feedPerKg ? `<div class="line"><span>Feed per kg sold</span><b>${nfmt(round(s.feedPerKg, 2))} kg</b></div>` : ''}
    </div>
    ${feed.length ? `<div class="summary small"><div class="line"><span><b>🌾 Feed used</b></span><b></b></div>${feed.map(g => `<div class="line"><span>${esc(g)}</span><b>${nfmt(s.feedByGrade[g])} kg · ${nfmt(round(s.feedByGrade[g] / bagKg(), 1))} bags</b></div>`).join('')}</div>` : ''}
    ${s.lastWeight ? `<p class="small">⚖️ Last avg weight: <b>${kgs(s.lastWeight)}</b> (${fmtDate(s.lastWeightDate)})</p>` : ''}
    ${s.meatStock ? `<p class="small">🔪 Cut meat not sold yet: <b>${kgs(s.meatStock)}</b></p>` : ''}
    ${lotCutSummaryHtml(l)}
    <div class="grid2" style="margin-bottom:10px">
      ${l.closed ? '' : `<button class="btn primary" data-act="sellLot" data-id="${id}">+ Sale</button><button class="btn" data-act="addEvent" data-id="${id}" data-type="dead">+ Process entry</button>
      <button class="btn" data-act="countCheck" data-id="${id}">🔢 Count check</button>`}
      <button class="btn ghost" data-act="editLot" data-id="${id}">✎ Edit lot</button>
      ${l.closed ? `<button class="btn ghost" data-act="reopenLot" data-id="${id}">↺ Reopen lot</button>` : `<button class="btn ghost" data-act="closeLot" data-id="${id}">✅ Close lot</button>`}
      <button class="btn redl" data-act="deleteLot" data-id="${id}">🗄 Archive lot</button>
    </div>
    ${lotDailyHtml(l)}
    <h3>History</h3>
    <div class="seg">${[['sales', `💰 Sales (${groups.sales.length})`], ['buy', `🛒 Purchases (${groups.buy.length})`], ['process', `📝 Process (${groups.process.length})`], ['all', 'All']]
      .map(([k, lab]) => `<button class="${lotHistTab === k ? 'on' : ''}" data-act="lotHist" data-id="${id}" data-v="${k}">${lab}</button>`).join('')}</div>
    ${lotHistTab === 'sales' && shown.length ? `<div class="summary small"><div class="line"><span>Total sales</span><b style="color:var(--green)">${money(sumAmt(shown))} · ${kgs(shown.reduce((a, r) => a + (Number(r.kg) || 0), 0))} · ${shown.reduce((a, r) => a + (Number(r.birds) || 0), 0)} birds</b></div></div>` : ''}
    ${lotHistTab === 'buy' && shown.length ? `<div class="summary small"><div class="line"><span>Total purchases</span><b style="color:var(--red)">${money(sumAmt(shown) + (Number(l.chickCost) || 0))}</b></div>
      <div class="line"><span>incl. first chicks</span><b>${money(l.chickCost || 0)}</b></div></div>` : ''}
    ${shown.length ? shown.slice(0, 300).map(itemHtml).join('') : '<p class="muted">No entries here yet.</p>'}
  `);
}
// day-by-day sales of one lot: chart of the last 14 days + every day that had sales
function lotDailyHtml(l) {
  const byDay = {};
  all('sale').filter(r => r.lotId === l.id).forEach(r => {
    const d = byDay[r.date] || (byDay[r.date] = { amount: 0, kg: 0, birds: 0, n: 0 });
    d.amount += Number(r.amount) || 0; d.kg += Number(r.kg) || 0; d.birds += Number(r.birds) || 0; d.n++;
  });
  const t = today(), days = [];
  for (let i = 13; i >= 0; i--) { const d = addDays(t, -i); days.push({ d, s: byDay[d] || { amount: 0 } }); }
  const max = Math.max(1, ...days.map(x => x.s.amount));
  const list = Object.keys(byDay).sort().reverse();
  return `<h3>📈 Daily sales</h3>
    <div class="card tight"><div class="bars" style="height:120px">${days.map(x => `<div class="bar ${x.d === t ? 'today' : ''}" data-act="dayDetail" data-d="${x.d}" data-id="${l.id}" style="cursor:pointer"><em>${x.s.amount ? shortMoney(x.s.amount) : ''}</em><i style="height:${Math.round(x.s.amount / max * 100)}%"></i><small>${adToBs(x.d).d}</small></div>`).join('')}</div>
      <div class="small muted" style="text-align:center;margin-top:4px">Last 14 days · tap a bar for that day</div></div>
    ${list.length ? `<details${list.length <= 7 ? ' open' : ''}><summary class="small" style="font-weight:800;color:var(--muted)">Every day with sales (${list.length})</summary>
      <div class="summary small" style="margin-top:6px">${list.map(d => `<div class="line" data-act="dayDetail" data-d="${d}" data-id="${l.id}" style="cursor:pointer"><span><b>${fmtDate(d, true)}</b><br><span class="muted">${byDay[d].n} sale${byDay[d].n > 1 ? 's' : ''} · ${kgs(byDay[d].kg)} · ${byDay[d].birds} birds</span></span><b style="color:var(--green)">${money(byDay[d].amount)} ›</b></div>`).join('')}</div></details>` : ''}`;
}
// everything recorded on one day (optionally for one lot)
// one box of the Today card: only that kind of entry for the day (🐔 live · ✂️ cut · 💀 dead · 🌾 grain)
const DAY_KINDS = {
  live: { label: '🐔 Live sold', f: r => r.kind === 'sale' && r.type === 'live' },
  cut: { label: '✂️ Cut', f: r => (r.kind === 'event' && (r.type === 'cut' || r.type === 'meatloss')) || (r.kind === 'sale' && r.type === 'meat' && Number(r.birds) > 0) },
  meat: { label: '🔪 Meat sold', f: r => r.kind === 'sale' && (r.type === 'meat' || r.type === 'parts') },
  dead: { label: '💀 Dead', f: r => r.kind === 'event' && r.type === 'dead' },
  grain: { label: '🌾 Grain sold', f: r => r.kind === 'grainsale' }
};
// day views (🐔 live · 🔪 meat · ✂️ cut): the chosen day and the 3 days before it, for quick reference
const RECENT_DAYS = {
  live: { label: '🐔 Live sold', row: p => [p.liveBirds ? '🐔 ' + p.liveBirds + ' bird' + (p.liveBirds === 1 ? '' : 's') : '', p.liveKg ? kgs(round(p.liveKg, 1)) : '', p.liveAmt ? money(p.liveAmt) : ''], tot: ['liveBirds', 'liveKg', 'liveAmt'] },
  meat: { label: '🔪 Meat sold', row: p => [p.meatKg ? '🔪 ' + kgs(round(p.meatKg, 1)) : '', '', p.meatAmt + p.partsAmt ? money(p.meatAmt + p.partsAmt) : ''], tot: ['meatKg', null, 'meatAmt', 'partsAmt'] },
  cut: { label: '✂️ Cut', row: p => [p.cutBirds ? '✂️ ' + p.cutBirds + ' bird' + (p.cutBirds === 1 ? '' : 's') : '', '', p.cutMeat ? '≈ ' + kgs(round(p.cutMeat, 1)) : ''], tot: ['cutBirds', null, 'cutMeat'] }
};
function recentDaysHtml(date, kind) {
  const R = RECENT_DAYS[kind]; if (!R) return '';
  const days = [0, 1, 2, 3].map(n => addDays(date, -n));
  const ps = days.map(d => periodStats(d, d)), t = {};
  ps.forEach(p => ['liveBirds', 'liveKg', 'liveAmt', 'meatKg', 'meatAmt', 'partsAmt', 'cutBirds', 'cutMeat'].forEach(k => { t[k] = (t[k] || 0) + (Number(p[k]) || 0); }));
  const cells = ([a, b, c]) => `<b>${a || '—'}${b ? `<small> · ${b}</small>` : ''}</b><em>${c}</em>`;
  return `<div class="cutdays"><div class="label">${R.label} · last 4 days</div>
    ${days.map((d, i) => `<button class="cutday ${d === date ? 'on' : ''}" data-act="dayKind" data-v="${kind}" data-d="${d}"><span>${esc(fmtDate(d))}<small> · ${WEEK_NE[weekday(d)]}</small></span>${cells(R.row(ps[i]))}</button>`).join('')}
    <div class="cutday tot"><span>4 days</span>${cells(R.row(t))}</div></div>`;
}
function openDayKind(date, kind) {
  const K = DAY_KINDS[kind] || DAY_KINDS.live, sum = (l, k) => l.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const list = Object.values(db.records).filter(r => !hidden(r) && r.date === date && K.f(r)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const sales = list.filter(r => r.kind === 'sale'), cuts = list.filter(r => r.kind === 'event' && r.type === 'cut');
  const lines = [];
  if (kind === 'live') lines.push(['Birds', sum(sales, 'birds')], ['Weight', kgs(sum(sales, 'kg'))], ['Amount', money(sum(sales, 'amount')), 'var(--green)']);
  const onHand = () => typeof meatOnHand === 'function' ? meatOnHand().reduce((a, x) => a + x.kg, 0) : 0;
  if (kind === 'cut') {
    const atSale = sales.filter(r => r.type === 'meat'), sb = sum(atSale, 'birds'), skg = sum(atSale, 'cutKg');
    const n = sum(cuts, 'count') + sb, kg = sum(cuts, 'qty') + skg, loss = list.filter(r => r.type === 'meatloss');
    lines.push(['✂️ Birds cut', n]);
    if (sb) lines.push(['· cut while selling meat', sb]);
    lines.push(['Meat from them', (skg ? '≈ ' : '') + kgs(round(kg, 2))]);
    if (n) lines.push(['Per bird', kgs(round(kg / n, 2))]);
    if (loss.length) lines.push(['Meat loss', kgs(sum(loss, 'qty')), 'var(--red)']);
    const sold = Object.values(db.records).filter(r => !hidden(r) && r.date === date && r.kind === 'sale' && r.type === 'meat');
    if (sold.length) lines.push(['🔪 Meat sold this day', kgs(sum(sold, 'kg'))]);
    if (date === today()) lines.push(['Meat on hand now', kgs(onHand())]);
  }
  if (kind === 'meat') {
    const meat = sales.filter(r => r.type === 'meat'), parts = sales.filter(r => r.type === 'parts');
    lines.push(['🔪 Meat sold', `${kgs(sum(meat, 'kg'))} · ${money(sum(meat, 'amount'))}`]);
    if (sum(meat, 'birds')) lines.push(['Extra birds cut at sale', sum(meat, 'birds')]);
    if (parts.length) lines.push(['🍗 Khutta-tauko', `${kgs(sum(parts, 'kg'))} · ${money(sum(parts, 'amount'))}`]);
    lines.push(['Amount', money(sum(sales, 'amount')), 'var(--green)']);
    if (date === today()) lines.push(['Meat on hand now', kgs(onHand())]);
  }
  if (kind === 'dead') lines.push(['Birds died', sum(list, 'count'), 'var(--red)']);
  if (kind === 'grain') { const kg = list.reduce((a, r) => a + (r.unit === 'kg' ? Number(r.qty) || 0 : (Number(r.qty) || 0) * bagKg()), 0); lines.push(['Sold', kg ? grainQtyText(kg) : '0'], ['Amount', money(sum(list, 'amount')), 'var(--green)']); }
  const chip = (k, l) => `<button class="chip sm ${k === kind ? 'on' : ''}" data-act="dayKind" data-v="${k}" data-d="${date}">${l}</button>`;
  const add = { live: ['sellLive', '+ Live sale'], cut: ['cutNew', '✂️ Cut chickens'], meat: ['sellMeat', '+ Meat sale'], dead: ['addEventDead', '+ Dead'], grain: ['sellGrain', '+ Grain sale'] }[kind];
  openSheet(`<h2 style="margin-bottom:2px">${K.label}</h2>
    <div class="small muted" style="margin-bottom:8px">${fmtDate(date, true)} · ${list.length} entr${list.length === 1 ? 'y' : 'ies'}</div>
    <div class="hstypes chips" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:8px">${chip('live', '🐔 Live')}${chip('meat', '🔪 Meat')}${chip('cut', '✂️ Cut')}${chip('grain', '🌾 Grain')}</div>
    <div class="summary">${lines.map(([a, b, c]) => `<div class="line"><span>${a}</span><b${c ? ` style="color:${c}"` : ''}>${b}</b></div>`).join('')}</div>
    ${recentDaysHtml(date, kind)}
    ${list.length ? `<div class="label" style="margin:10px 0 4px">${fmtDate(date)} · entries</div>` : ''}
    ${list.length ? list.map(r => itemHtml(r)).join('') : `<p class="muted">Nothing for ${esc(K.label.replace(/^\S+\s/, '').toLowerCase())} on this day.</p>`}
    <div class="btnrow" style="margin-top:10px"><button class="btn ghost" data-act="dayKind" data-v="${kind}" data-d="${addDays(date, -1)}">‹ ${esc(fmtDate(addDays(date, -1)))}</button>
      ${date < today() ? `<button class="btn ghost" data-act="dayKind" data-v="${kind}" data-d="${addDays(date, 1)}">${esc(fmtDate(addDays(date, 1)))} ›</button>` : ''}</div>
    <div class="btnrow" style="margin-top:8px"><button class="btn ghost" data-act="dayDetail" data-d="${date}">📋 Everything this day</button>${date === today() && add ? `<button class="btn green" data-act="dayKindAdd" data-v="${kind}">${add[1]}</button>` : ''}</div>
    <div style="height:10px"></div><button class="btn big primary" data-act="closeSheet">Close</button>`);
}
function openDay(date, lotId, fromCal) {
  const lot = lotId ? lotById(lotId) : null;
  const inLot = r => !lotId || r.lotId === lotId;
  const day = Object.values(db.records).filter(r => !hidden(r) && r.date === date && inLot(r));
  const sales = day.filter(r => r.kind === 'sale' || (!lotId && r.kind === 'grainsale'));
  const buys = day.filter(r => r.kind === 'purchase' || (r.kind === 'event' && r.type === 'restock'));
  const proc = day.filter(r => r.kind === 'event' && r.type !== 'restock');
  const shop = lotId || !fromCal ? [] : day.filter(r => r.kind === 'shop');
  const sum = (l, k) => l.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const by = t => sales.filter(r => r.type === t);
  const perLot = {};
  if (!lotId) sales.filter(r => r.lotId).forEach(r => { perLot[r.lotId] = (perLot[r.lotId] || 0) + (Number(r.amount) || 0); });
  const sh = shopSum(shop);
  const kh = lotId || !fromCal ? { line: '', list: '' } : dayKhetiHtml(date);
  const wd = WEEK_NE[weekday(date)] + 'बार', bb = adToBs(date);
  openSheet(`${lot ? `<button class="btn sm ghost" data-act="openLot" data-id="${lot.id}">‹ Back to ${esc(lot.name)}</button>` : `<button class="btn sm ghost" data-act="${fromCal ? 'sheetBack' : 'openCalendar'}" data-d="${date}">‹ पात्रो · ${BS_MONTHS_NE[bb.m - 1]} ${neNum(bb.y)}</button>`}
    <h2>${fmtDate(date, true)}${lot ? ' · ' + esc(lot.name) : ''}</h2>
    <div class="small muted" style="margin:-6px 0 10px">${BS_MONTHS_NE[bb.m - 1]} ${neNum(bb.d)}, ${neNum(bb.y)} · ${wd} · AD ${date}</div>
    ${fromCal ? dayPanchangHtml(date) : ''}
    ${fromCal && !kh.line && !sales.length && !buys.length && !proc.length && !shop.length && !all('mill').some(r => r.date === date) ? '<p class="muted">Nothing recorded on this day.</p>' : ''}
    <div class="summary" ${fromCal && !kh.line && !sales.length && !buys.length && !shop.length ? 'style="display:none"' : ''}>
      ${kh.line}
      ${sales.length || !fromCal ? `<div class="line"><span><b>Sales</b> (${sales.length})</span><b style="font-size:22px;color:var(--green)">${money(sum(sales, 'amount'))}</b></div>` : ''}
      ${by('live').length ? `<div class="line"><span>🐔 Live sold</span><b>${kgs(sum(by('live'), 'kg'))} · ${sum(by('live'), 'birds')} birds · ${money(sum(by('live'), 'amount'))}</b></div>` : ''}
      ${by('meat').length ? `<div class="line"><span>🔪 Meat sold</span><b>${kgs(sum(by('meat'), 'kg'))}${sum(by('meat'), 'birds') ? ' · ' + sum(by('meat'), 'birds') + ' cut' : ''} · ${money(sum(by('meat'), 'amount'))}</b></div>` : ''}
      ${(() => { const cuts = proc.filter(r => r.type === 'cut'), dd = proc.filter(r => r.type === 'dead').reduce((a, r) => a + (Number(r.count) || 0), 0), cb = cuts.reduce((a, r) => a + (Number(r.count) || 0), 0), cm = cuts.reduce((a, r) => a + (Number(r.qty) || 0), 0);
        return (cb ? `<div class="line"><span>✂️ Cut</span><b>${cb} bird${cb > 1 ? 's' : ''} → ${kgs(cm)} meat</b></div>` : '') + (dd ? `<div class="line"><span>💀 Dead</span><b>${dd}</b></div>` : ''); })()}
      ${by('parts').length ? `<div class="line"><span>🍗 Khutta-tauko</span><b>${kgs(sum(by('parts'), 'kg'))} · ${money(sum(by('parts'), 'amount'))}</b></div>` : ''}
      ${sales.filter(r => r.kind === 'grainsale').length ? `<div class="line"><span>🌾 Grain sold</span><b>${grainQtyText(sales.filter(r => r.kind === 'grainsale').reduce((a, r) => a + (r.unit === 'kg' ? Number(r.qty) || 0 : (Number(r.qty) || 0) * bagKg()), 0))} · ${money(sum(sales.filter(r => r.kind === 'grainsale'), 'amount'))}</b></div>` : ''}
      ${Object.keys(perLot).map(id => `<div class="line"><span class="muted">${esc(lotName(id))}</span><b>${money(perLot[id])}</b></div>`).join('')}
      ${buys.length ? `<div class="line"><span><b>Bought</b> (${buys.length})</span><b style="color:var(--red)">${money(sum(buys, 'amount'))}</b></div>` : ''}
      ${shop.length ? `<div class="line"><span>🏪 Shop collected</span><b>${money(sh.total)} <span class="small muted">(goods ${money(sh.goods)})</span></b></div>` : ''}
    </div>
    ${kh.list}
    ${fromCal && all('mill').some(r => r.date === date) ? `<h3>🏭 Mill · ${money(millRange(date, date).total)}</h3>${all('mill').filter(r => r.date === date).map(millItemHtml).join('')}` : ''}
    ${sales.length ? `<h3>💰 Sales</h3>${sales.sort((a, b) => a.createdAt - b.createdAt).map(itemHtml).join('')}` : lotId ? '<p class="muted">No sales this day.</p>' : ''}
    ${buys.length ? `<h3>🛒 Purchases</h3>${buys.map(itemHtml).join('')}` : ''}
    ${proc.length ? `<h3>📝 Process</h3>${proc.map(itemHtml).join('')}` : ''}
    ${shop.length ? `<h3>🏪 Shop</h3>${shop.map(r => `<button class="item" data-act="editShopFromDay" data-id="${r.id}"><div class="ic" style="background:var(--green-l)">🏪</div><div class="mid"><div class="t">Collected ${money((Number(r.cash) || 0) + (Number(r.qr) || 0))}${r.goods ? ' · Goods ' + money(r.goods) : ''}</div><div class="s">Cash ${money(r.cash)} · QR ${money(r.qr)} · ${whoWhen(r)}</div></div></button>`).join('')}` : ''}
    <div style="height:10px"></div>
    <div class="btnrow"><button class="btn ghost" data-act="${fromCal ? 'calDay' : 'dayShift'}" data-d="${addDays(date, -1)}" data-id="${lotId || ''}">‹ ${esc(fmtDate(addDays(date, -1)))}</button>
      ${date < today() || fromCal ? `<button class="btn ghost" data-act="${fromCal ? 'calDay' : 'dayShift'}" data-d="${addDays(date, 1)}" data-id="${lotId || ''}">${esc(fmtDate(addDays(date, 1)))} ›</button>` : ''}</div>
    <div style="height:10px"></div>${fromCal ? '<button class="btn big primary" data-act="sheetBack">‹ Back to पात्रो</button>' : '<button class="btn big primary" data-act="closeSheet">Close</button>'}`);
  if (fromCal) sheetBackFn = () => { openCalendar(date); const sh = $('#sheet'); if (sh && calScroll && calYM.join('-') === calScrollYM) sh.scrollTop = calScroll; };
}

function openLotForm(lot) {
  lotDraft = Object.assign({ kind: 'lot', name: '', breed: 'broiler', startDate: today(), chicks: '', chickCost: '', closed: false, note: '' }, lot || {});
  if (lot && lot.id) lotDraft.mix = lotMix(lot).map(m => Object.assign({}, m));
  lotDraft.nameManual = !!(lot && lot.id && lot.name && !/^[A-Za-z]+\d{2}(_\d{1,2})?_\d+_\d+$/.test(lot.name));
  if (!lotDraft.name) updateLotAutoName(true);
  const d = lotDraft;
  openSheet(`<h2>${d.id ? 'Edit lot' : 'New lot'}</h2><div id="lotForm">
    <div class="field"><label>Chicks by type <span class="muted">(fill one or more)</span></label>
      <div class="summary" style="padding:10px">
        <div class="lotgrid small muted" style="font-weight:800;margin-bottom:2px"><span>Paid chicks</span><span>🎁 Free</span><span>Rs / chick</span></div>
        ${breeds().filter(b => !b.hidden || (d.mix || []).some(x => x.breed === b.id)).map(b => { const m = (d.mix || []).find(x => x.breed === b.id); return `<div style="margin-bottom:8px"><b>🐔 ${esc(b.name)}</b>
        <div class="lotgrid"><input data-mix="${b.id}" type="number" inputmode="numeric" value="${m && m.chicks ? m.chicks : ''}" placeholder="0" class="lotin">
        <input data-mixfree="${b.id}" type="number" inputmode="numeric" value="${m && m.free ? m.free : ''}" placeholder="0" class="lotin">
        <input data-mixrate="${b.id}" type="number" inputmode="decimal" step="any" value="${m && m.rate ? m.rate : ''}" placeholder="Rs" class="lotin"></div></div>`; }).join('')}
        <div class="row between" style="gap:6px;flex-wrap:wrap"><span class="row" style="gap:6px"><button class="btn sm ghost" data-act="addBreed">+ New type</button><button class="btn sm ghost" data-act="lotFreePer50">🎁 1 free per 50</button></span>
          <b>Total: <span id="mixTotal">${lotTotalTxt(d)}</span></b></div>
        <div class="hint">🎁 Free (bonus) chicks count as birds but not in the cost or the lot name.</div></div></div>
    <div class="field"><label>Chicks arrived on (नेपाली)</label>${bsDateHtml('lot', d.startDate)}</div>
    <div class="field"><label>Lot name <span class="muted">(automatic)</span></label><input data-lf="name" value="${esc(d.name)}" autocomplete="off">
      <div class="hint">Month+year _ day _ lot no. in that month _ chicks, e.g. Ashar83_10_1_100</div></div>
    <div class="field"><label>Chick cost total Rs <span class="muted">(auto = paid × rate, or type it)</span></label><input data-lf="chickCost" ${calcAttrs()} value="${esc(d.chickCost == null || (lotAutoCost(d) && round(num(d.chickCost)) === round(lotAutoCost(d))) ? '' : d.chickCost)}" placeholder="${lotAutoCost(d) ? round(lotAutoCost(d)) : '—'}" id="lotCostIn"></div>
    <div class="hint" id="lotCostHint" style="margin-top:-8px;margin-bottom:12px">${esc(lotCostHint(d))}</div>
    <div class="field"><label>Note <span class="muted">(optional)</span></label><textarea data-lf="note">${esc(d.note || '')}</textarea></div>
    <button class="btn big green" data-act="saveLot">✔ ${d.id ? 'Update lot' : 'Add lot'}</button>
    ${d.id ? `<div style="height:10px"></div><button class="btn big redl" data-act="deleteLot" data-id="${d.id}">🗄 Archive (delete) lot</button>${historyHtml(d.id)}` : ''}
  </div>`);
}

function saveLotForm() {
  $$('#lotForm [data-lf]').forEach(el => { lotDraft[el.dataset.lf] = el.value; });
  readLotMix();
  const d = lotDraft;
  const chicks = num(d.chicks);
  if (!chicks) { toast('Enter number of chicks for at least one type'); return; }
  if (!String(d.name || '').trim()) d.nameManual = false;
  if (!d.nameManual) updateLotAutoName(true);
  d.name = String(d.name || '').trim().replace(/\s+/g, '_');
  if (!d.name) { toast('Enter a lot name'); return; }
  const dup = lotByName(d.name);
  if (dup && dup.id !== d.id) { toast(`Lot ${d.name} already exists`); return; }
  const auto = lotAutoCost(d), typed = num(d.chickCost);
  const rec = Object.assign({}, d, { chicks: Math.round(chicks), free: Math.round(num(d.free) || 0), chickCost: typed != null ? typed : (auto ? round(auto, 2) : null), note: (d.note || '').trim() });
  if (!rec.free) delete rec.free;
  delete rec.nameManual;
  put(rec);
  closeSheet(); render();
  toast(`Lot ${rec.name} ${d.id ? 'updated' : 'added'} ✓${rec.free ? ` · ${rec.chicks} + 🎁${rec.free} free = ${rec.chicks + rec.free} chicks` : ''}`);
}

// ---------- RECORDS ----------
function renderRecords() {
  const f = recFilter;
  let list = Object.values(db.records).filter(r => !hidden(r) && (r.kind === 'sale' || r.kind === 'event' || r.kind === 'purchase' || r.kind === 'grainsale'));
  if (f.kind === 'sale') list = list.filter(r => r.kind === 'sale' || r.kind === 'grainsale');
  else if (f.kind === 'grain') list = list.filter(r => r.kind === 'grainsale');
  else if (f.kind === 'live' || f.kind === 'meat') list = list.filter(r => r.kind === 'sale' && r.type === f.kind);
  else if (f.kind === 'event') list = list.filter(r => r.kind === 'event');
  else if (f.kind === 'buy') list = list.filter(r => r.kind === 'purchase');
  else if (f.kind === 'flag') list = list.filter(r => (r.kind === 'sale' || r.kind === 'purchase' || r.kind === 'grainsale') && r.flag);
  if (f.lot) list = list.filter(r => r.lotId === f.lot);
  if (f.user) list = list.filter(r => (r.by || r.device) === f.user);
  list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
  const sales = list.filter(r => r.kind === 'sale');
  const totKg = sales.reduce((a, r) => a + (Number(r.kg) || 0), 0), totAmt = sales.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  let html = '', lastDate = null;
  const byDay = {};
  sales.forEach(r => { byDay[r.date] = (byDay[r.date] || 0) + (Number(r.amount) || 0); });
  list.slice(0, f.limit).forEach(r => {
    if (r.date !== lastDate) { lastDate = r.date; html += `<div class="dayhead"><span>${fmtDate(r.date, true)}</span><span>${byDay[r.date] ? money(byDay[r.date]) : ''}</span></div>`; }
    html += itemHtml(r);
  });
  $('#repBody').innerHTML = `
    <div class="seg">${[['all', 'All'], ['sale', 'Sales'], ['live', 'Live'], ['meat', 'Meat'], ['grain', 'Grain'], ['buy', 'Bought'], ['event', 'Process'], ['flag', '⚑ Flag']]
      .map(([k, l]) => `<button class="${f.kind === k ? 'on' : ''}" data-act="recKind" data-v="${k}">${l}</button>`).join('')}</div>
    ${knownUsers().length > 1 ? `<div class="chips" style="margin-bottom:8px"><button class="chip sm ${!f.user ? 'on' : ''}" data-act="recUser" data-v="">All users</button>${knownUsers().map(u => `<button class="chip sm ${f.user === u ? 'on' : ''}" data-act="recUser" data-v="${esc(u)}">👤 ${esc(u)}</button>`).join('')}</div>` : ''}
    <div class="chips" style="margin-bottom:12px"><button class="chip ${!f.lot ? 'on' : ''}" data-act="recLot" data-id="">All lots</button>
      ${lots().map(l => `<button class="chip ${f.lot === l.id ? 'on' : ''}" data-act="recLot" data-id="${l.id}">${esc(l.name)}</button>`).join('')}</div>
    ${sales.length ? `<div class="card tight row between"><div><div class="label">Sales shown</div><b style="font-size:22px">${money(totAmt)}</b></div><div style="text-align:right"><div class="label">${sales.length} sales</div><b style="font-size:22px">${kgs(totKg)}</b></div></div>` : ''}
    <div class="btnrow" style="margin-bottom:6px"><button class="btn ghost sm" data-act="goSellNew">+ Sale</button><button class="btn ghost sm" data-act="goBuyNew">+ Purchase</button><button class="btn ghost sm" data-act="addEvent" data-id="${f.lot}">+ Process</button></div>
    ${html || '<div class="card empty"><div class="e">📋</div><p>No records yet.</p></div>'}
    ${list.length > f.limit ? `<button class="btn big ghost" data-act="recMore">Show more (${list.length - f.limit})</button>` : ''}`;
}
function editRec(id) {
  const r = db.records[id];
  if (!r) return;
  if (r.kind === 'shop') { openShopEdit(r.id); return; }
  if (r.kind === 'credit') { creditClick('crEdit', { dataset: { id: r.id } }); return; }
  if (r.kind === 'mill') { millClick('millEdit', { dataset: { id: r.id } }); return; }
  if (r.kind === 'millcost') { openMillBill(Object.assign({}, r)); return; }
  if (KHETI_KINDS.includes(r.kind)) { khetiEditRec(r); return; }
  if (r.kind === 'sale') goSell(r);
  else if (r.kind === 'grainsale') { sellDraft = Object.assign({}, r, { type: 'grain', amountManual: true }); closeSheet(); go('sell'); }
  else if (r.kind === 'purchase') goBuy(r);
  else if (r.kind === 'event' && r.type === 'cut') openCutForm(r);
  else if (r.kind === 'event') openEventForm(Object.assign({}, r));
}
function deleteRec(id, after) {
  const r = db.records[id];
  if (!r) return;
  const blocked = KHETI_KINDS.includes(r.kind) ? khetiDeleteBlock(r) : '';
  if (blocked) { info("Can't delete yet", `<p>${esc(blocked)}</p>`, '', false); return; }
  ask({ title: 'Delete this entry?', sub: r.kind === 'mill' || r.kind === 'millcost' || r.kind === 'credit' ? recSummary(r) : r.kind === 'calnote' ? r.text : KHETI_KINDS.includes(r.kind) ? khetiRecSummary(r) : r.kind === 'sale' ? `${kgs(r.kg)} ${r.type} · ${money(r.amount)} · ${fmtDate(r.date)}` : r.kind === 'purchase' ? `Bought ${purchaseTitle(r)} · ${money(r.amount)}` : r.kind === 'grainsale' ? `Sold grain ${r.grade} · ${money(r.amount)}` : `${lotName(r.lotId)}: ${eventTitle(r)}`,
    buttons: [{ label: '🗑 Delete', value: 'yes', cls: 'red' }, { label: 'Keep', value: 'no' }],
    onAnswer: a => {
      if (a !== 'yes') return;
      removeRec(id);
      if (typeof millDraft !== 'undefined' && millDraft && millDraft.id === id) millDraft = null;
      if (typeof creditDraft !== 'undefined' && creditDraft && creditDraft.id === id) creditDraft = null;
      if (sellDraft && sellDraft.id === id) { sellDraft = newSellDraft(sellDraft); if (view === 'sell') go('records'); }
      if (buyDraft && buyDraft.id === id) { buyDraft = null; if (view === 'buy') go('records'); }
      render(); toast('Deleted', id, true);
      if (after) after();
    } });
}
function deleteLot(id) {
  const l = lotById(id);
  if (!l) return;
  const n = Object.values(db.records).filter(r => !r.deleted && r.lotId === id).length;
  ask({ title: `Archive lot ${l.name}?`, sub: `It disappears from Home, reports and voice${n ? ', together with its ' + n + ' entries' : ''}. Nothing is deleted — restore it any time from Reports → Lots → 🗄 Archive.`,
    buttons: [{ label: `🗄 Archive ${esc(l.name)}`, value: 'yes', cls: 'red' }, { label: 'Keep', value: 'no' }],
    onAnswer: a => {
      if (a !== 'yes') return;
      archiveLot(id);
      if (sellDraft && sellDraft.lotId === id) sellDraft = null;
      closeSheet(); render(); toast(`Lot ${l.name} moved to archive`, null);
    } });
}
function openArchive() {
  const list = archivedLots();
  openSheet(`<h2>🗄 Archived lots</h2>
    <p class="small muted">Archived lots and their entries are hidden from Home, reports and voice. Restore brings everything back.</p>
    ${list.length ? list.map(l => {
      const n = Object.values(db.records).filter(r => !r.deleted && r.lotId === l.id);
      const sales = n.filter(r => r.kind === 'sale').reduce((a, r) => a + (Number(r.amount) || 0), 0);
      return `<div class="card tight">
        <div class="row between" style="align-items:flex-start"><div style="min-width:0"><b style="font-size:19px;word-break:break-all">${esc(l.name)}</b>
          <div class="small muted">${esc(breedName(l.breed))} · ${l.chicks} chicks · from ${fmtDate(l.startDate, true)}</div>
          <div class="small muted">${n.length} entries · sales ${money(sales)} · archived ${fmtDate(l.archivedAt, true)}</div></div></div>
        <button class="btn green" style="width:100%;margin-top:10px" data-act="restoreLot" data-id="${l.id}">↺ Restore</button></div>`; }).join('')
      : '<div class="card empty"><div class="e">🗄</div><p>The archive is empty.</p></div>'}
    <button class="btn big ghost" data-act="closeSheet">Close</button>`);
}

// ---------- SETTINGS ----------
let settingsTab = 'kheti';
const SETTINGS_TABS = [['kheti', '🌾 Kheti'], ['poultry', '🐔 Chicken'], ['shop', '🏪 Shop'], ['mill', '🏭 Mill'], ['other', '⋯ Others']];
function renderSettings() {
  const m = db.meta, pend = Object.keys(m.pending).length;
  const counts = { sale: all('sale').length, event: all('event').length, lot: all('lot').length };
  const tab = SETTINGS_TABS.some(t => t[0] === settingsTab) ? settingsTab : 'kheti';
  const exp = list => `<div class="grid2">${list.map(([v, l]) => `<button class="btn" data-act="exportCsv" data-v="${v}">📄 ${l}</button>`).join('')}</div>`;
  const parts = {
    kheti: () => `${khetiSettingsHtml()}
    <h2>Kheti reports</h2>
    <div class="card">${exp([['kheti', 'Kheti (CSV)'], ['khetiwork', 'Kheti work (CSV)']])}</div>`,
    poultry: () => `
    <h2>🐔 Chicken types & prices</h2>
    <div class="card">
      ${breedPriceTable('sp')}
      <div class="field" style="margin-top:12px"><label>🍗 Khutta-tauko price Rs/kg</label><input data-set="partsPrice" type="number" inputmode="decimal" value="${getSet('partsPrice')}"></div>
      <h3>🌾 Grain rates (per bora)</h3>
      ${feedRateTable()}
      <div class="field"><label>When I don't say live or meat, use</label>
        <div class="chips"><button class="chip live ${getSet('defaultType') === 'live' ? 'on' : ''}" data-act="setDefType" data-v="live">🐔 Live</button>
        <button class="chip meat ${getSet('defaultType') === 'meat' ? 'on' : ''}" data-act="setDefType" data-v="meat">🔪 Meat</button></div></div>
      <div class="grid2">
        <div class="field"><label>Low stock alert (birds)</label><input data-set="lowStock" type="number" inputmode="numeric" value="${getSet('lowStock')}"></div>
        <div class="field"><label>Weight at day 30 (kg/bird)</label><input data-growth="d30" type="number" inputmode="decimal" step="any" value="${growth().d30}"></div>
        <div class="field"><label>Weight at day 45 (kg/bird)</label><input data-growth="d45" type="number" inputmode="decimal" step="any" value="${growth().d45}"></div>
        <div class="field"><label>Weight at day 60 (kg/bird)</label><input data-growth="d60" type="number" inputmode="decimal" step="any" value="${growth().d60}"></div>
        <div class="field"><label>Maximum weight (kg/bird)</label><input data-growth="max" type="number" inputmode="decimal" step="any" value="${growth().max}"></div>
        <div class="field"><label>Meat from 1 bird (% of live)</label><input data-set="dressPct" type="number" inputmode="numeric" value="${getSet('dressPct')}"><div class="hint">Used to guess chickens cut</div></div>
        <div class="field"><label>Feed bag size (kg)</label><input data-set="bagKg" type="number" inputmode="numeric" value="${bagKg()}"></div>
        <div class="field"><label>Ask for count every (days)</label><input data-set="checkDays" type="number" inputmode="numeric" value="${getSet('checkDays')}"><div class="hint">0 = never</div></div>
      </div>
      <p class="small muted">Types, prices and alerts are shared with all your phones.</p>
    </div>

    <h2>Chicken reports</h2>
    <div class="card">${exp([['sales', 'Sales (CSV)'], ['process', 'Process (CSV)'], ['lots', 'Lots (CSV)'], ['purchases', 'Purchases (CSV)']])}
      <div style="height:8px"></div><button class="btn big ghost" data-act="shareSummary">💬 Share today's chicken summary</button></div>`,
    shop: () => `<h2>🏪 Shop</h2>
    <div class="card">
      <p class="small muted" style="margin-top:0">The shop register keeps each day's 💵 cash, 📱 QR (eSewa, Khalti, Fonepay) and 📦 goods bought. It is separate from the chicken accounts.</p>
      ${exp([['shop', 'Shop (CSV)']])}
      <div style="height:8px"></div>
      <div class="btnrow" style="margin-bottom:8px"><button class="btn" data-act="go" data-view="credit">📒 Udharo</button><button class="btn" data-act="exportCsv" data-v="credit">📄 Udharo (CSV)</button></div>
      <div class="btnrow"><button class="btn" data-act="shareShop">💬 Share shop report</button><button class="btn ghost" data-act="section" data-v="shop">🏪 Open shop</button></div>
    </div>`,
    mill: () => `<h2>🏭 Mill rates <span class="small muted">per पाथी</span></h2>
    <div class="card"><div class="summary">${millItems().filter(x => !x.hidden).map(x => `<div class="line"><span>${esc(x.ne)} <span class="small muted">${esc(x.en)}</span></span><b>${x.rate ? money(x.rate) : '—'}</b></div>`).join('')}</div>
      <div class="btnrow" style="margin-top:8px"><button class="btn primary" data-act="millRates">✎ Change rates</button><button class="btn ghost" data-act="listOpen" data-k="mill">✎ Edit / delete kinds</button><button class="btn ghost" data-act="exportCsv" data-v="mill">📄 Mill (CSV)</button></div>
      <p class="small muted">The mill's servicing is kept in 🚜 My machines (type “Mill”); electricity bills in ⚙️ Mill → ⚡ Bill.</p></div>`,
    other: () => `<h2>Open the app in</h2>
    <div class="card"><div class="chips">${Object.keys(SECTIONS).map(k => `<button class="chip ${openSectionPref() === k ? 'on' : ''}" data-act="setOpenSection" data-v="${k}">${SECTIONS[k].label}</button>`).join('')}</div>
      <div class="hint">Only for this phone. Each phone can open in its own section.</div></div>
    <h2>Voice</h2>
    <div class="card">
      <div class="field"><label>Voice language</label><select data-meta="voiceLang">
        ${[['en-IN', 'English (India) — best for Nepali accent'], ['en-US', 'English (US)'], ['ne-NP', 'नेपाली (Nepali)'], ['hi-IN', 'हिन्दी (Hindi)']].map(([v, l]) => `<option value="${v}" ${m.voiceLang === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></div>
      <label class="switch"><span><b>Speak replies</b><br><span class="small muted">The app talks back after voice commands</span></span><input type="checkbox" data-meta="speakOn" ${m.speakOn ? 'checked' : ''}></label>
      <label class="switch"><span><b>Listen for my answer</b><br><span class="small muted">After a question, the mic opens by itself</span></span><input type="checkbox" data-meta="autoListen" ${m.autoListen ? 'checked' : ''}></label>
      <label class="switch"><span><b>Confirm before saving</b><br><span class="small muted">Show what I heard and ask “Save?”</span></span><input type="checkbox" data-meta="confirmVoice" ${m.confirmVoice ? 'checked' : ''}></label>
      <div class="btnrow" style="margin-top:12px"><button class="btn" data-act="help">📖 Voice commands</button>${HAS_ANDROID ? '<button class="btn ghost" data-act="voiceSettings">Offline voice</button>' : ''}</div>
    </div>

    <h2>Phones & sync</h2>
    <div class="card">
      <div class="field"><label>👤 Who is using this phone</label><button class="btn big ghost" data-act="switchUser">👤 ${esc(currentUser())} — tap to change</button><div class="hint">Every new entry and change is saved with this name and the time.</div></div>
      <div class="field"><label>This phone's name</label><input data-meta="deviceName" value="${esc(m.deviceName)}"><div class="hint">Shown on every entry, so you know who recorded it.</div></div>
      <div class="field"><label>Google Sheet sync link</label><input data-meta="syncUrl" value="${esc(m.syncUrl)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off"></div>
      <div class="field"><label>Farm sync key</label><input data-meta="syncKey" value="${esc(m.syncKey)}" placeholder="same on every phone" autocomplete="off"></div>
      <div class="summary small">
        <div class="line"><span>Status</span><b>${!m.syncUrl ? 'Not set up' : syncing ? 'Syncing…' : m.syncError ? '⚠ ' + esc(m.syncError) : '✓ OK'}</b></div>
        <div class="line"><span>Last sync</span><b>${m.lastSync ? new Date(m.lastSync).toLocaleString() : '—'}</b></div>
        <div class="line"><span>Waiting to upload</span><b>${pend}</b></div>
      </div>
      <div class="btnrow"><button class="btn primary" data-act="syncNow">☁️ Sync now</button><button class="btn ghost" data-act="syncHelp">How to set up</button></div>
      <h3>No internet? Use a sync file</h3>
      <p class="small muted">Send the file to the other phone (WhatsApp, Bluetooth, Drive), then “Import” there. Entries are merged — nothing is duplicated.</p>
      <div class="btnrow"><button class="btn" data-act="exportSync">📤 Send sync file</button><button class="btn" data-act="importSync">📥 Import</button></div>
    </div>

    ${updatesCardHtml()}
    <h2>Change log & backup</h2>
    <div class="card">
      <button class="btn big ghost" data-act="openFullLog">📜 Change log — everything (Kheti, chicken, shop, settings)</button>
      <p class="small muted">The sync file (above) is also a full backup.</p>
    </div>
    <p class="small muted" style="text-align:center">Gram Hisab v${APP_VERSION} · ${fields().length} fields · ${counts.lot} lots · ${counts.sale} sales · ${all('shop').length} shop days</p>`
  };
  $('#v-settings').innerHTML = `<div class="seg settabs" style="margin-top:6px">${SETTINGS_TABS.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="settingsTab" data-v="${k}">${l}</button>`).join('')}</div>${parts[tab]()}`;
}
function openPriceSheet() {
  openSheet(`<h2>Prices by chicken type</h2><p class="small muted">Rs per kg. Used as the default rate for each sale.</p>
    <div id="priceForm">${breedPriceTable('bp')}
    <div class="field" style="margin-top:12px"><label>🍗 Khutta-tauko Rs/kg</label><input data-p="partsPrice" type="number" inputmode="decimal" value="${getSet('partsPrice')}"></div>
    <h3>🌾 Grain rates</h3>${feedRateTable()}</div>
    <button class="btn big green" data-act="savePrices">✔ Save prices</button>
    <p class="small muted">Tip: say “set giriraj meat price 650”.</p>`);
}

function openSyncSetup() {
  openSheet(`<h2>Use on many phones</h2>
    <p>All phones share one Google Sheet. Do this <b>once</b> on a computer or phone (5 minutes):</p>
    <ol class="steps">
      <li>Open <b>sheets.google.com</b> and create a blank sheet named <b>Gram Hisab</b>.</li>
      <li>Menu <b>Extensions → Apps Script</b>. Delete what is there and paste the code from the file <b>GramHisab-Sync.gs</b> (I gave it to you with the app).</li>
      <li>In the code, change <code>SYNC_KEY</code> to a secret word, e.g. <code>myfarm2026</code>. Press 💾 Save.</li>
      <li>Click <b>Deploy → New deployment</b> → type <b>Web app</b>. “Execute as”: <b>Me</b>. “Who has access”: <b>Anyone</b>. Click Deploy and allow access.</li>
      <li>Copy the <b>Web app URL</b> (ends with <code>/exec</code>).</li>
      <li>On <b>every phone</b>: Settings → paste the link and the same sync key → <b>Sync now</b>.</li>
    </ol>
    <p class="small muted">Phones sync automatically when the app opens, after each entry, and every 2 minutes. Without internet, entries wait and upload later. The sheet also shows readable Sales, Process and Lots tabs.</p>
    <button class="btn big primary" data-act="closeSheet">OK</button>`);
}
function onboarding() {
  openSheet(`<span class="logo-img logo-big"></span><h2 style="text-align:center" lang="ne">ग्राम हिसाब</h2><p style="text-align:center;margin-top:-6px"><b>Gram Hisab</b> · गाउँको हिसाब, तपाईंको साथी</p>
    <p class="muted" style="text-align:center">Record sales, deaths and feed by voice. Let's set a few things.</p>
    <div id="onbForm">
    <div class="field"><label>👤 Your name (who is entering)</label><input data-o="userName" value="${esc(db.meta.userName || '')}" placeholder="e.g. Ram"></div>
    <div class="field"><label>Name of this phone</label><input data-o="deviceName" value="${esc(db.meta.deviceName)}"></div>
    <label style="font-size:14px;font-weight:800;color:var(--muted)">Prices (Rs per kg) — fill what you sell</label>
    ${breedPriceTable('op')}
    <button class="btn big green" data-act="saveOnb">Continue → add first lot</button>
    <div style="height:10px"></div>
    <button class="btn big ghost" data-act="syncHelpFromOnb">I already use it on another phone</button>
    <div style="height:10px"></div>
    <button class="btn big ghost" data-act="pasteSetup">🚚 Moving from the old Gram Hisab? Paste setup code</button></div>`);
}

// ---------- export / import ----------
const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
function exportCsv(which) {
  let rows, name;
  if (which === 'kheti' || which === 'khetiwork') ({ rows, name } = khetiCsv(which));
  else if (which === 'mill') ({ rows, name } = millCsv());
  else if (which === 'credit') ({ rows, name } = creditCsv());
  else if (which === 'sales') {
    rows = [['Date (BS)', 'Date (AD)', 'Lot', 'Chicken type', 'Sale type', 'Kg', 'Birds', 'Rate', 'Amount', 'Invoice', 'Flag', 'Note', 'Phone']];
    all('sale').sort((a, b) => a.date.localeCompare(b.date)).forEach(r => rows.push([bsIso(r.date), r.date, lotName(r.lotId), breedName(r.breed || lotBreed(lotById(r.lotId))), r.type, r.kg, r.birds || '', r.rate, r.amount, r.invoice || '', r.flag ? 'FLAG' : '', r.note || '', r.device || '']));
    all('grainsale').sort((a, b) => a.date.localeCompare(b.date)).forEach(r => rows.push([bsIso(r.date), r.date, '', 'Grain ' + r.grade, 'grain', r.unit === 'kg' ? r.qty : r.qty * bagKg(), '', r.rate, r.amount, r.invoice || '', r.flag ? 'FLAG' : '', (r.unit === 'kg' ? '' : r.qty + ' bora ') + (r.note || ''), r.device || '']));
    name = 'chicken-sales-' + bsIso(today()) + '.csv';
  } else if (which === 'shop') {
    rows = [['Date (BS)', 'Date (AD)', 'Cash', 'QR', 'Collected', 'Goods bought', 'Collected − goods', 'Note', 'Phone']];
    all('shop').sort((a, b) => a.date.localeCompare(b.date)).forEach(r => { const c = (Number(r.cash) || 0) + (Number(r.qr) || 0); rows.push([bsIso(r.date), r.date, r.cash || 0, r.qr || 0, c, r.goods || 0, c - (Number(r.goods) || 0), r.note || '', r.device || '']); });
    name = 'shop-' + bsIso(today()) + '.csv';
  } else if (which === 'purchases') {
    rows = [['Date (BS)', 'Date (AD)', 'Category', 'Grain size', 'Item', 'Qty', 'Unit', 'Rate', 'Amount', 'Supplier', 'Bill no.', 'Credit', 'For lot', 'Note', 'Phone']];
    all('purchase').sort((a, b) => a.date.localeCompare(b.date)).forEach(r => rows.push([bsIso(r.date), r.date, (PURCHASE_CATS[r.category] || {}).label || r.category, r.grade || '', r.item || '', r.qty == null ? '' : r.qty, r.unit || '', r.rate == null ? '' : r.rate, r.amount, r.supplier || '', r.invoice || '', r.flag ? 'CREDIT' : '', r.lotId ? lotName(r.lotId) : '', r.note || '', r.device || '']));
    name = 'chicken-purchases-' + bsIso(today()) + '.csv';
  } else if (which === 'process') {
    rows = [['Date (BS)', 'Date (AD)', 'Lot', 'Type', 'Grain size', 'Item', 'Birds', 'Qty', 'Unit', 'Cost', 'Note', 'Phone']];
    all('event').sort((a, b) => a.date.localeCompare(b.date)).forEach(r => rows.push([bsIso(r.date), r.date, lotName(r.lotId), (EVENT_TYPES[r.type] || {}).label || r.type, r.grade || '', r.item || '', r.count == null ? '' : r.count, r.qty == null ? '' : r.qty, r.unit || '', r.amount == null ? '' : r.amount, r.note || '', r.device || '']));
    name = 'chicken-process-' + bsIso(today()) + '.csv';
  } else {
    const st = computeStats();
    rows = [['Lot', 'Chicken type', 'Start (BS)', 'Status', 'Chicks', 'Dead', 'Mortality %', 'Sold live', 'Cut', 'Left', 'Live kg', 'Meat kg', 'Sales Rs', 'Chick cost', 'Feed cost', 'Medicine cost', 'Other cost', 'Total cost', 'Profit Rs', 'Profit per bird', 'Feed kg', 'Feed per kg sold']];
    lots().forEach(l => { const s = st[l.id]; rows.push([l.name, breedName(l.breed), bsIso(l.startDate), l.closed ? 'Closed ' + bsIso(l.closedDate || '') : 'Active', s.totalIn, s.dead, round(s.mortality, 1), s.soldBirds, s.cutBirds, s.remaining, round(s.liveKg), round(s.meatKg), round(s.revenue), round(s.costChicks), round(s.costFeed), round(s.costMed), round(s.costOther), round(s.expenses), round(s.profit), round(s.profitPerBird), round(s.feedKg), round(s.feedPerKg, 2)]); });
    name = 'chicken-lots-' + bsIso(today()) + '.csv';
  }
  saveTextFile(name, 'text/csv', csv(rows), ok => toast(ok ? 'Saved ' + name : 'Not saved'));
}

function exportSync() {
  const data = { app: 'chickenkhata', kind: 'sync', version: 1, from: db.meta.deviceName, exportedAt: new Date().toISOString(), records: Object.values(db.records) };
  const name = 'gram-hisab-' + normName(db.meta.deviceName).slice(0, 12) + '-' + today() + '.json';
  saveTextFile(name, 'application/json', JSON.stringify(data), ok => toast(ok ? 'Saved. Now send this file to the other phone and Import it there.' : 'Not saved'));
}
function importSync() {
  openTextFile(text => {
    if (!text) { toast('No file opened'); return; }
    let data;
    try { data = JSON.parse(text); } catch (e) { toast('This is not a Gram Hisab sync file'); return; }
    if (!data || data.app !== 'chickenkhata' || !Array.isArray(data.records)) { toast('This is not a Gram Hisab sync file'); return; }
    const before = {};
    data.records.forEach(r => { if (r && r.id) before[r.id] = db.records[r.id] && db.records[r.id].updatedAt; });
    const n = mergeRecords(data.records);
    if (db.meta.syncUrl) data.records.forEach(r => { if (r && r.id && db.records[r.id] && db.records[r.id].updatedAt !== before[r.id]) db.meta.pending[r.id] = 1; });
    persist(true); render(); scheduleSync(500);
    info('Import finished', `<p style="font-size:20px"><b>${n}</b> new or changed entries merged from <b>${esc(data.from || 'other phone')}</b>.</p>`, '', false);
  });
}
function shareSummary() {
  const t = today(), s = periodStats(t, t), st = computeStats();
  const lines = [`🐔 Gram Hisab — ${fmtDate(t, true)}`, `Sales: ${money(s.amount)} (${s.count} sales)`, `Live: ${kgs(s.liveKg)} · Meat: ${kgs(s.meatKg)}`, `Dead today: ${s.dead}`, '',
    ...activeLots().map(l => `${l.name}: ${st[l.id].remaining} left (day ${st[l.id].age})`)];
  shareText(lines.join('\n'));
}

// ---------- Nepali date picker ----------
// A date field: [Today] [Yesterday] [📅 Kartik 8] — the 📅 button opens the Nepali calendar to tap a day.
// The day / month / year boxes are kept hidden (they hold the value). opts.chips === false: the screen draws its own buttons.
function bsDateLabel(ad) { const b = adToBs(ad), tb = adToBs(today()), n = daysBetween(ad, today()); return b ? `${BS_MONTHS[b.m - 1]} ${b.d}${b.y !== tb.y ? ', ' + b.y : ''}${n >= 2 ? ` · ${n}d ago` : n <= -2 ? ` · in ${-n}d` : ''}` : ad; }
function bsDateHtml(key, adIso, opts) {
  adIso = adIso || today();
  const b = adToBs(adIso), tb = adToBs(today()), t = today(), y = addDays(t, -1);
  const years = [];
  for (let yy = tb.y - 2; yy <= tb.y + 1; yy++) years.push(yy);
  if (!years.includes(b.y)) years.unshift(b.y);
  const opt = (v, l, sel) => `<option value="${v}" ${sel ? 'selected' : ''}>${l}</option>`;
  let days = '';
  for (let d = 1; d <= bsDays(b.y, b.m); d++) days += opt(d, d, d === b.d);
  return `<div class="bsdate hidden" data-bsdate="${key}">
      <select data-bsp="d">${days}</select>
      <select data-bsp="m">${BS_MONTHS.map((m, i) => opt(i + 1, m, i + 1 === b.m)).join('')}</select>
      <select data-bsp="y">${years.map(yy => opt(yy, yy, yy === b.y)).join('')}</select>
    </div>
    ${opts && opts.chips === false ? '' : `<div class="chips datechips">
      <button class="chip ${adIso === t ? 'on' : ''}" data-act="bsQuick" data-key="${key}" data-days="0">Today</button>
      <button class="chip ${adIso === y ? 'on' : ''}" data-act="bsQuick" data-key="${key}" data-days="-1">Yesterday</button>
      <button class="chip ${adIso !== t && adIso !== y ? 'on' : ''}" data-act="bsCalToggle" data-key="${key}">📅 <span data-bshint="${key}">${esc(bsDateLabel(adIso))}</span> ▾</button></div>`}
    <div data-bscalbox="${key}"></div>`;
}

function readBsDate(wrap) {
  const g = p => Number(wrap.querySelector(`[data-bsp=${p}]`).value);
  return bsToAd(g('y'), g('m'), g('d'));
}

function setBsDraftDate(key, ad) {
  if (key === 'sell' && sellDraft) sellDraft.date = ad;
  else if (key === 'ev' && eventDraft) eventDraft.date = ad;
  else if (key === 'lot' && lotDraft) { lotDraft.startDate = ad; updateLotAutoName(); }
  else if (key === 'buy' && buyDraft) buyDraft.date = ad;
  else if (key === 'credit' && creditDraft) { $$('#creditForm [data-cr]').forEach(el => { creditDraft[el.dataset.cr] = el.value; }); creditDraft.date = ad; renderCredit(); }
  else if (key === 'shopedit' && shopEdit) { shopEditRead(); shopEdit.date = ad; }
  else if (key === 'cut' && cutDraft) { readCutForm(); cutDraft.date = ad; }
  else if (key === 'mill' && millDraft) { $$('#millForm [data-ml]').forEach(el => { millDraft[el.dataset.ml] = el.value; }); millDraft.date = ad; renderMill(); }
  else if (key === 'millbill') millBillDate = ad;
  else if (key === 'ksvc' && svcDraft) { readServiceForm(); const nd = svcDraft.nextDate && svcDraft.date ? daysBetween(svcDraft.date, svcDraft.nextDate) : 0; svcDraft.date = ad; if (nd) svcDraft.nextDate = addDays(ad, nd); }
  else if (/^k/.test(key)) khetiDate(key, ad);
  else if (key === 'shop' && shopDraft) { $$('#shopForm [data-s]').forEach(el => { shopDraft[el.dataset.s] = el.value; }); shopDraft.date = ad; renderShop(); }
}

function bsDateChanged(sel) {
  const wrap = sel.closest('[data-bsdate]');
  const key = wrap.dataset.bsdate;
  const y = Number(wrap.querySelector('[data-bsp=y]').value), m = Number(wrap.querySelector('[data-bsp=m]').value);
  const dSel = wrap.querySelector('[data-bsp=d]');
  const max = bsDays(y, m), cur = Math.min(Number(dSel.value), max);
  if (dSel.options.length !== max) { let h = ''; for (let d = 1; d <= max; d++) h += `<option value="${d}" ${d === cur ? 'selected' : ''}>${d}</option>`; dSel.innerHTML = h; }
  const ad = readBsDate(wrap);
  const hint = document.querySelector(`[data-bshint=${key}]`);
  if (hint) hint.textContent = bsDateLabel(ad);
  $$(`[data-act=bsQuick][data-key=${key}]`).forEach(c => c.classList.toggle('on', ad === addDays(today(), Number(c.dataset.days))));
  $$(`[data-act=bsCalToggle][data-key=${key}]`).forEach(c => c.classList.toggle('on', ad !== today() && ad !== addDays(today(), -1)));
  setBsDraftDate(key, ad);
}

function bsQuick(key, days) {
  const ad = addDays(today(), days), b = adToBs(ad);
  const wrap = document.querySelector(`[data-bsdate=${key}]`);
  if (!wrap) return;
  wrap.querySelector('[data-bsp=y]').value = b.y;
  wrap.querySelector('[data-bsp=m]').value = b.m;
  bsDateChanged(wrap.querySelector('[data-bsp=m]'));
  wrap.querySelector('[data-bsp=d]').value = b.d;
  bsDateChanged(wrap.querySelector('[data-bsp=d]'));
}

function readLotMix() {
  const mix = [];
  $$('#lotForm [data-mix]').forEach(el => {
    const n = Math.round(num(el.value) || 0), fe = $(`#lotForm [data-mixfree="${el.dataset.mix}"]`), f = Math.round(num(fe && fe.value) || 0);
    const old = (lotDraft.mix || []).find(x => x.breed === el.dataset.mix);
    const re = $(`#lotForm [data-mixrate="${el.dataset.mix}"]`), rt = num(re && re.value);
    if (n > 0 || f > 0 || (old && old.added)) mix.push(Object.assign({ breed: el.dataset.mix, chicks: n }, f ? { free: f } : {}, rt ? { rate: rt } : {}, old && old.added ? { added: true } : {}));
  });
  lotDraft.mix = mix;
  lotDraft.chicks = mix.reduce((a, m) => a + m.chicks, 0);          // paid chicks (lot name uses this)
  lotDraft.free = mix.reduce((a, m) => a + (m.free || 0), 0);
  lotDraft.breed = mix.length ? mix[0].breed : lotDraft.breed;
  const t = $('#mixTotal'); if (t) t.textContent = lotTotalTxt(lotDraft);
  const ci = $('#lotCostIn'), ch = $('#lotCostHint'), ac = lotAutoCost(lotDraft);
  if (ci) ci.placeholder = ac ? round(ac) : '—';
  if (ch) ch.textContent = lotCostHint(lotDraft);
}
// chick cost from the rates: paid chicks × Rs per chick, added up over the types (free chicks cost nothing)
function lotAutoCost(d) { return (d.mix || []).reduce((a, m) => a + (Number(m.chicks) || 0) * (Number(m.rate) || 0), 0); }
function lotCostHint(d) {
  const parts = (d.mix || []).filter(m => m.rate && m.chicks).map(m => `${m.chicks} × ${money(m.rate)}`);
  const typed = num(($('#lotForm [data-lf=chickCost]') || {}).value != null ? $('#lotForm [data-lf=chickCost]').value : '');
  return parts.length ? `${parts.join(' + ')} = ${money(lotAutoCost(d))}${typed != null && round(typed) !== round(lotAutoCost(d)) ? ' · you typed ' + money(typed) : ''}` : 'Type Rs per chick (@) to work out the cost, or type the total here.';
}
function lotTotalTxt(d) { const p = num(d.chicks) || 0, f = num(d.free) || 0; return f ? `${p} + 🎁${f} = ${p + f} chicks` : `${p} chicks`; }
function updateLotAutoName(silent) {
  const d = lotDraft;
  if (!d || d.nameManual) return;
  const old = d.id ? db.records[d.id] : null;
  const sameMonth = old && adToBs(old.startDate) && adToBs(d.startDate) && adToBs(old.startDate).m === adToBs(d.startDate).m && adToBs(old.startDate).y === adToBs(d.startDate).y;
  d.seq = sameMonth && old.seq ? old.seq : nextLotSeq(d.startDate, d.id);
  d.name = lotAutoName(d.startDate, d.seq, num(d.chicks) || 0);
  if (!silent) { const el = $('#lotForm [data-lf=name]'); if (el) el.value = d.name; }
}

function breedPriceTable(prefix) {
  return `<div class="summary" style="padding:10px">
    <div class="row" style="font-size:13px;font-weight:800;color:var(--muted);padding:0 2px 6px"><span style="flex:1.3">Type</span><span style="flex:1">🐔 Live /kg</span><span style="flex:1">🔪 Meat /kg</span></div>
    ${breeds().filter(b => !b.hidden).map(b => `<div class="row" style="gap:6px;margin-bottom:8px">
      <b style="flex:1.3;min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(b.name)}</b>
      <input style="flex:1;min-width:0;border:2px solid var(--line);border-radius:12px;padding:10px;font-size:18px;font-weight:700" data-${prefix}="${b.id}" data-ptype="live" type="number" inputmode="decimal" value="${b.live || ''}" placeholder="—">
      <input style="flex:1;min-width:0;border:2px solid var(--line);border-radius:12px;padding:10px;font-size:18px;font-weight:700" data-${prefix}="${b.id}" data-ptype="meat" type="number" inputmode="decimal" value="${b.meat || ''}" placeholder="—">
    </div>`).join('')}
    <div class="row" style="gap:6px"><button class="btn sm ghost" data-act="addBreed">+ Add chicken type</button><button class="btn sm ghost" data-act="listOpen" data-k="breeds">✎ Edit / delete types</button></div>
  </div>`;
}

function feedRateTable() {
  const r = feedRates(), inp = (g, k) => `<input style="flex:1;min-width:0;border:2px solid var(--line);border-radius:12px;padding:10px;font-size:18px;font-weight:700" data-fr="${g}" data-fk="${k}" type="number" inputmode="decimal" value="${r[g][k] || ''}" placeholder="—">`;
  return `<div class="summary" style="padding:10px">
    <div class="row" style="font-size:13px;font-weight:800;color:var(--muted);padding:0 2px 6px"><span style="flex:.7">Grain</span><span style="flex:1">🛒 Buy /bora</span><span style="flex:1">💰 Sell /bora</span></div>
    ${FEED_GRADES.map(g => `<div class="row" style="gap:6px;margin-bottom:4px"><b style="flex:.7">🌾 ${g}</b>${inp(g, 'buy')}${inp(g, 'sell')}</div>
      <div class="small muted" style="margin:0 0 8px 2px">${r[g].buy || r[g].sell ? `per kg: buy ${money(r[g].buy / bagKg())} · sell ${money(r[g].sell / bagKg())}` : '&nbsp;'}</div>`).join('')}
    <div class="small muted">1 bora = ${bagKg()} kg (change in Settings)</div>
  </div>`;
}
function saveFeedRateInputs() {
  const r = feedRates();
  $$('[data-fr]').forEach(el => { r[el.dataset.fr][el.dataset.fk] = num(el.value) || 0; });
  setSet('feedRates', r);
}
function readBreedPrices(prefix) {
  const list = breeds().map(b => Object.assign({}, b));
  $$(`[data-${prefix}]`).forEach(el => { const b = list.find(x => x.id === el.dataset[prefix]); if (b) b[el.dataset.ptype] = num(el.value) || 0; });
  return list;
}

// ---------- BUY (purchases) ----------
function newBuyDraft(keep) {
  return { kind: 'purchase', category: (keep && keep.category) || 'feed', grade: (keep && keep.grade) || '', item: '', qty: '', unit: (keep && keep.unit) || 'bags', rate: '', amount: '',
    amountManual: false, date: (keep && keep.date) || today(), supplier: (keep && keep.supplier) || '', invoice: '', flag: false, lotId: '', note: '' };
}
function goBuy(rec) {
  buyDraft = rec ? Object.assign({}, rec, { qty: rec.qty == null ? '' : rec.qty, rate: rec.rate == null ? '' : rec.rate, amount: rec.amount == null ? '' : rec.amount, amountManual: true }) : null;
  if (rec && !rec.id) buyDraft.amountManual = rec.amount != null;
  closeSheet();
  go('buy');
}
function knownItems(cat) {
  const set = {};
  Object.values(db.records).forEach(r => { if (!hidden(r) && r.item && ((r.kind === 'purchase' && r.category === cat) || (r.kind === 'event' && r.type === cat))) set[r.item.trim()] = 1; });
  return Object.keys(set).sort();
}
function knownSuppliers() {
  const set = {};
  all('purchase').forEach(r => { if (r.supplier) set[r.supplier.trim()] = 1; });
  return Object.keys(set).sort();
}
function buyCalc(d) {
  const qty = num(d.qty) || 0;
  let rate = num(d.rate);
  if (rate == null && d.category === 'feed' && d.grade) rate = feedRateFor(d.grade, 'buy', d.unit) || null;
  const amount = d.amountManual && num(d.amount) != null ? num(d.amount) : (rate != null ? round(qty * rate, 2) : 0);
  return { qty, rate, amount };
}
function renderBuy() {
  if (!buyDraft) buyDraft = newBuyDraft();
  const d = buyDraft, c = buyCalc(d), cat = PURCHASE_CATS[d.category] || PURCHASE_CATS.other;
  const inv = computeInventory();
  const si = STOCK_CATS.includes(d.category) ? inv[stockKey(d.category, d)] : null;
  $('#v-buy').innerHTML = `
    <h2>${d.id ? 'Edit purchase' : 'New purchase'}</h2>
    <div class="card" id="buyForm">
      <div class="field"><label>What did you buy?</label><div class="chips">${Object.keys(PURCHASE_CATS).map(k => `<button class="chip ${d.category === k ? 'on' : ''}" data-act="buyCat" data-v="${k}">${PURCHASE_CATS[k].icon} ${PURCHASE_CATS[k].label}</button>`).join('')}</div></div>
      ${d.category === 'feed' ? `<div class="field"><label>Grain size</label><div class="chips">${FEED_GRADES.concat(['']).map(g => `<button class="chip ${(d.grade || '') === g ? 'on' : ''}" data-act="buyGrade" data-v="${g}">${g || 'Other'}</button>`).join('')}</div></div>`
        : `<div class="field"><label>${cat.label} name</label><input data-b="item" list="buyItems" value="${esc(d.item || '')}" placeholder="e.g. ${d.category === 'vitamin' ? 'Vitamin AD3' : d.category === 'vaccine' ? 'Ranikhet (F1)' : d.category === 'medicine' ? 'Amprolium' : 'Feeder'}" autocomplete="off">
          <datalist id="buyItems">${knownItems(d.category).map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>`}
      <div class="grid2">
        <div class="field"><label>Quantity</label><input data-b="qty" type="number" inputmode="decimal" step="any" value="${esc(d.qty)}" placeholder="0"></div>
        <div class="field"><label>Unit</label><select data-b="unit">${cat.units.map(u => `<option value="${u}" ${d.unit === u ? 'selected' : ''}>${u === 'bags' ? 'bora (bag)' : u}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>Rate Rs per ${esc(d.unit === 'bags' ? 'bora' : d.unit || 'unit')}</label><input data-b="rate" type="number" inputmode="decimal" step="any" value="${esc(d.rate)}" placeholder="${d.category === 'feed' && d.grade && feedRateFor(d.grade, 'buy', d.unit) ? feedRateFor(d.grade, 'buy', d.unit) : '0'}">
        ${d.category === 'feed' && d.grade ? `<div class="hint">Saved ${esc(d.grade)} buying rate: ${feedRates()[d.grade].buy ? money(feedRates()[d.grade].buy) + ' / bora (' + money(feedRates()[d.grade].buy / bagKg()) + '/kg)' : 'not set'}</div>` : ''}</div>
      <div class="totalbox" style="background:var(--red-l);color:var(--red)"><span><b style="font-size:15px">TOTAL PAID</b><br><span class="small" id="buyCalcTxt">${d.amountManual ? 'entered by you' : nfmt(c.qty) + ' × ' + money(c.rate || 0)}</span></span><b id="buyTotal">${money(c.amount)}</b></div>
      <div class="field"><label>Total (change only if different)</label><input data-b="amount" ${calcAttrs('#buyForm [data-b=qty]', '#buyForm [data-b=rate]')} value="${d.amountManual ? esc(d.amount) : ''}" placeholder="${round(c.amount)}"></div>
      <div class="field"><label>Date (नेपाली)</label>${bsDateHtml('buy', d.date)}</div>
      <div class="field"><label>Shop / supplier <span class="muted">(optional)</span></label><input data-b="supplier" list="buySup" value="${esc(d.supplier || '')}" placeholder="—" autocomplete="off">
        <datalist id="buySup">${knownSuppliers().map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="field"><label>Bill no. <span class="muted">(optional)</span></label><input data-b="invoice" value="${esc(d.invoice || '')}" placeholder="—" autocomplete="off"></div>
      <div class="field"><label>Only for one lot? <span class="muted">(optional — then it is charged to that lot directly, not kept in stock)</span></label>
        <div class="choice">${activeLots().map(l => `<button class="chip ${d.lotId === l.id ? 'on' : ''}" style="text-align:left" data-act="buyLot" data-id="${l.id}">${esc(l.name)}</button>`).join('') || '<span class="muted small">No active lots</span>'}</div></div>
      <label class="switch"><span><b>⚑ Bought on credit</b><br><span class="small muted">Not paid yet (udharo)</span></span><input type="checkbox" data-b="flag" ${d.flag ? 'checked' : ''}></label>
      <div class="field" style="margin-top:10px"><label>Note <span class="muted">(optional)</span></label><input data-b="note" value="${esc(d.note || '')}" placeholder="—" autocomplete="off"></div>
      <button class="btn big green" data-act="saveBuy">✔ ${d.id ? 'Update purchase' : 'Save purchase'}</button>
      ${d.id ? `<div style="height:10px"></div><div class="btnrow"><button class="btn ghost" data-act="cancelEditBuy">Cancel</button><button class="btn redl" data-act="deleteRec" data-id="${d.id}">🗑 Delete</button></div>${historyHtml(d.id)}` : ''}
    </div>
    ${si && si.boughtAll ? `<p class="muted small" style="text-align:center">In stock now: <b>${esc(si.label)} ${fmtStockQty(si)}</b></p>` : ''}
    <p class="muted small" style="text-align:center">Or tap 🎤 and say “bought 10 bags B2 feed for 34000”</p>`;
}
function readBuyForm() {
  $$('#buyForm [data-b]').forEach(el => { const f = el.dataset.b; if (f === 'flag') buyDraft.flag = el.checked; else if (f !== 'amount') buyDraft[f] = el.value; });
}
function buyInput(el) {
  const f = el.dataset.b, d = buyDraft;
  if (f === 'flag') d.flag = el.checked;
  else if (f === 'amount') { d.amount = el.value; d.amountManual = el.value !== ''; }
  else d[f] = el.value;
  if (f === 'unit') { renderBuy(); return; }
  const c = buyCalc(d);
  const tot = $('#buyTotal'), txt = $('#buyCalcTxt');
  if (tot) tot.textContent = money(c.amount);
  if (txt) txt.textContent = d.amountManual ? 'entered by you' : nfmt(c.qty) + ' × ' + money(c.rate || 0);
  const amt = $('#buyForm [data-b=amount]');
  if (amt && !d.amountManual) amt.placeholder = round(c.amount);
}
function saveBuyForm(okBig) {
  readBuyForm();
  const d = buyDraft, c = buyCalc(d);
  if (!c.amount) { toast('Enter the rate or the total paid'); return; }
  if (!okBig && d.category === 'feed' && bigFeedQty(c.qty, d.unit)) {
    const q = c.qty, back = () => renderBuy();
    askBigFeedQty(q, () => { Object.assign(buyDraft, { qty: '1', rate: '', amount: String(q), amountManual: true }); back(); setTimeout(() => saveBuyForm(true), 50); }, () => { back(); setTimeout(() => saveBuyForm(true), 50); }, back);
    return;
  }
  if (d.category !== 'feed' && d.category !== 'other' && d.category !== 'equipment' && !String(d.item || '').trim()) { toast('Enter the name, e.g. Amprolium'); return; }
  const rec = { kind: 'purchase', date: d.date || today(), category: d.category, grade: d.category === 'feed' ? (d.grade || '') : '', item: d.category === 'feed' ? '' : String(d.item || '').trim(),
    qty: c.qty || null, unit: d.unit, rate: c.rate != null ? c.rate : (c.qty ? round(c.amount / c.qty, 2) : null), amount: c.amount,
    supplier: String(d.supplier || '').trim(), invoice: String(d.invoice || '').trim(), flag: !!d.flag, lotId: d.lotId || '', note: String(d.note || '').trim() };
  const editing = !!d.id;
  if (editing) { rec.id = d.id; rec.createdAt = d.createdAt; rec.heard = d.heard; }
  put(rec);
  if (rec.category === 'feed' && rec.grade && num(d.rate) != null) askFeedRate(rec.grade, 'buy', perBag(num(d.rate), rec.unit), false, () => {});
  const sl = stockLeftNote(rec.category, rec);
  toast(`${editing ? 'Updated' : 'Saved'} ✓ bought ${purchaseTitle(rec)} · ${money(rec.amount)}. ${sl.text}`, editing ? null : rec.id);
  buyDraft = newBuyDraft(rec);
  render();
  if (editing) go('records');
}

// ---------- REPORTS ----------
function goReport(tab, period) {
  if (tab) reportTab = tab;
  if (period) reportPeriod = period;
  go('reports');
}
function reportRange(key) {
  const t = today(), b = adToBs(t);
  const fyStartY = b.m >= 4 ? b.y : b.y - 1;
  switch (key) {
    case 'lastmonth': { const y = b.m === 1 ? b.y - 1 : b.y, m = b.m === 1 ? 12 : b.m - 1; return [bsToAd(y, m, 1), bsToAd(y, m, bsDays(y, m)), BS_MONTHS[m - 1] + ' ' + y]; }
    case 'fy': return [bsToAd(fyStartY, 4, 1), t, 'This year (FY ' + fyStartY + '/' + pad2((fyStartY + 1) % 100) + ')'];
    case 'lastfy': return [bsToAd(fyStartY - 1, 4, 1), addDays(bsToAd(fyStartY, 4, 1), -1), 'Last year (FY ' + (fyStartY - 1) + '/' + pad2(fyStartY % 100) + ')'];
    case 'all': return ['0000-00-00', '9999-99-99', 'All time'];
    default: return [bsMonthStart(t), t, BS_MONTHS[b.m - 1] + ' ' + b.y + ' (this month)'];
  }
}
function renderReports() {
  logAll = false;
  const tabs = [['profit', '📊 Profit'], ['lots', '🐣 Lots'], ['stock', '📦 Stock'], ['records', '📋 Records'], ['log', '📜 Log']];
  $('#v-reports').innerHTML = `<div class="seg" style="margin-top:6px">${tabs.map(([k, l]) => `<button class="${reportTab === k ? 'on' : ''}" data-act="repTab" data-v="${k}">${l}</button>`).join('')}</div><div id="repBody"></div>`;
  ({ profit: renderProfit, lots: renderLots, stock: renderStock, records: renderRecords, log: renderLog })[reportTab]();
}
function renderProfit() {
  const [from, to, label] = reportRange(reportPeriod);
  const R = farmReport(from, to);
  const st = computeStats();
  const lotList = lots().filter(l => reportPeriod === 'all' || (l.startDate <= to && (!l.closed || !l.closedDate || l.closedDate >= from)));
  const line = (k, v, style) => `<div class="line"><span>${k}</span><b ${style ? `style="${style}"` : ''}>${v}</b></div>`;
  $('#repBody').innerHTML = `
    <div class="chips" style="margin-bottom:12px">${[['month', 'This month'], ['lastmonth', 'Last month'], ['fy', 'This year'], ['lastfy', 'Last year'], ['all', 'All time']]
      .map(([k, l]) => `<button class="chip sm ${reportPeriod === k ? 'on' : ''}" data-act="repPeriod" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="card ${R.profit >= 0 ? 'today' : ''}" style="${R.profit < 0 ? 'background:var(--red);color:#fff' : ''}">
      <div class="label" style="color:rgba(255,255,255,.85)">${esc(label)}</div>
      <div class="label" style="color:rgba(255,255,255,.85);margin-top:8px">${R.profit >= 0 ? 'Profit' : 'Loss'}</div>
      <div class="huge">${money(Math.abs(R.profit))}</div>
      <div class="grid2" style="margin-top:12px">
        <div class="stat" style="background:rgba(255,255,255,.18)"><b>${money(R.sales)}</b><span style="color:rgba(255,255,255,.85)">Money in (sales)</span></div>
        <div class="stat" style="background:rgba(255,255,255,.18)"><b>${money(R.costs)}</b><span style="color:rgba(255,255,255,.85)">Money out (costs)</span></div>
      </div>
    </div>
    <h3>Sales</h3>
    <div class="summary">
      ${line('🐔 Live', kgs(R.liveKg) + ' · ' + money(R.liveRev))}
      ${line('🔪 Meat', kgs(R.meatKg) + ' · ' + money(R.meatRev))}
      ${R.partsRev ? line('🍗 Khutta-tauko', kgs(R.partsKg) + ' · ' + money(R.partsRev)) : ''}
      ${R.grainRev ? line('🌾 Grain sold', nfmt(round(R.grainKg / bagKg(), 1)) + ' bora · ' + money(R.grainRev)) : ''}
      ${line('Number of sales', R.salesCount)}
      ${R.credit ? line('⚑ Not yet received (credit)', money(R.credit), 'color:var(--red)') : ''}
      ${line('<b>Total sales</b>', money(R.sales), 'color:var(--green);font-size:20px')}
    </div>
    <h3>Costs</h3>
    <div class="summary">
      ${line('🐣 Chicks (' + R.chicks + ')', money(R.chicksCost))}
      ${line('🌾 Feed / grain', money(R.feed))}
      ${line('💊 Medicine, vitamin, vaccine', money(R.med))}
      ${R.equip ? line('🧰 Equipment', money(R.equip)) : ''}
      ${R.other + R.expenses ? line('🧾 Other expenses', money(R.other + R.expenses)) : ''}
      ${R.payable ? line('⚑ Bought on credit (to pay)', money(R.payable), 'color:var(--red)') : ''}
      ${line('<b>Total costs</b>', money(R.costs), 'color:var(--red);font-size:20px')}
    </div>
    <div class="summary small">
      ${line('Dead birds', R.dead)}
      ${line('Feed bought / used', nfmt(round(R.feedKgBought)) + ' / ' + nfmt(round(R.feedKgUsed)) + ' kg')}
      ${line('Stock in hand now (value)', money(R.stockValue))}
      <div class="muted" style="padding-top:6px">Profit = sales − everything bought or spent in this period. Feed and medicine still in stock are shown above (not subtracted twice).</div>
    </div>
    <h3>Profit by lot</h3>
    ${lotList.length ? lotList.map(l => { const s = st[l.id]; return `<button class="item" data-act="openLot" data-id="${l.id}" style="align-items:flex-start">
      <div class="ic">${l.closed ? '📦' : '🐣'}</div>
      <div class="mid"><div class="t">${esc(l.name)} <span class="pill purple">${esc(breedName(l.breed))}</span></div>
        <div class="s">Sales ${money(s.revenue)} · Cost ${money(s.expenses)}<br>Dead ${s.dead} (${round(s.mortality, 1)}%) · Sold ${s.birdsOut} birds · ${kgs(s.kg)}${s.feedPerKg ? ' · Feed/kg ' + nfmt(round(s.feedPerKg, 2)) : ''}</div></div>
      <div class="amt" style="color:${s.profit >= 0 ? 'var(--green)' : 'var(--red)'}">${s.profit >= 0 ? '' : '−'}${money(Math.abs(s.profit))}${s.birdsOut ? `<div class="small muted">${money(s.profitPerBird)}/bird</div>` : ''}</div></button>`; }).join('')
      : '<p class="muted">No lots in this period.</p>'}
    <p class="small muted">Lot profit counts all of a lot's life: chick cost, purchases made for that lot, feed &amp; medicine used (at average bought price) and other expenses.</p>
    <div class="grid2" style="margin-top:10px"><button class="btn" data-act="shareReport">💬 Share report</button><button class="btn" data-act="exportCsv" data-v="lots">📄 Lots (CSV)</button></div>`;
}
function reportText() {
  const [from, to, label] = reportRange(reportPeriod);
  const R = farmReport(from, to), st = computeStats();
  return [`🐔 Gram Hisab — ${label}`, `Sales: ${money(R.sales)} (live ${kgs(R.liveKg)}, meat ${kgs(R.meatKg)})`,
    `Costs: ${money(R.costs)} (chicks ${money(R.chicksCost)}, feed ${money(R.feed)}, medicine ${money(R.med)}, other ${money(R.other + R.expenses + R.equip)})`,
    `${R.profit >= 0 ? 'PROFIT' : 'LOSS'}: ${money(Math.abs(R.profit))}`, R.credit ? `To receive (credit sales): ${money(R.credit)}` : '', R.payable ? `To pay (credit purchases): ${money(R.payable)}` : '', '',
    ...lots().filter(l => !l.closed || (l.closedDate || '') >= from).map(l => `${l.name}: profit ${money(st[l.id].profit)}, left ${st[l.id].remaining}, dead ${st[l.id].dead}`)].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}
function renderStock() {
  const inv = computeInventory();
  const list = Object.keys(inv).filter(k => k[0] !== '_').map(k => inv[k]).filter(i => i.boughtAll || i.used)
    .sort((a, b) => STOCK_CATS.indexOf(a.cat) - STOCK_CATS.indexOf(b.cat) || a.label.localeCompare(b.label));
  const group = cat => list.filter(i => i.cat === cat);
  $('#repBody').innerHTML = `
    <button class="btn big primary" data-act="goBuyNew">🛒 Record a purchase</button>
    ${list.length ? STOCK_CATS.filter(c => group(c).length).map(c => `<h3>${PURCHASE_CATS[c].icon} ${PURCHASE_CATS[c].label}</h3>
      ${group(c).map(i => `<div class="card tight">
        <div class="row between"><b style="font-size:19px">${esc(i.label)}</b><b style="font-size:22px;color:${i.left <= 0 ? 'var(--red)' : 'var(--green)'}">${fmtStockQty(i)}</b></div>
        ${i.lastBuy ? `<div class="small" style="margin-top:4px">🛒 Last bought <b>${fmtDate(i.lastBuy.date, true)}</b>${daysAgo(i.lastBuy.date) ? ' · <b>' + daysAgo(i.lastBuy.date).slice(3) + '</b>' : ''}${i.lastBuy.qty ? ' · ' + nfmt(i.lastBuy.qty) + ' ' + (i.cat === 'feed' && (i.lastBuy.unit || 'bags') === 'bags' ? 'bora' : esc(i.lastBuy.unit || '')) : ''}${i.lastBuy.amount ? ' · ' + money(i.lastBuy.amount) : ''}</div>` : ''}
        <div class="small muted" style="margin-top:4px">Bought ${fmtStockQty(i, i.bought)} · Used ${fmtStockQty(i, i.used)}${i.avg ? ' · Avg ' + money(i.cat === 'feed' ? i.avg * bagKg() : i.avg) + '/' + (i.cat === 'feed' ? 'bag' : i.unit || 'unit') : ''}${i.value ? ' · Worth ' + money(i.value) : ''}</div>
      </div>`).join('')}`).join('')
      : '<div class="card empty"><div class="e">📦</div><p>No purchases yet.<br>Say “bought 10 bags B2 feed for 34000”.</p></div>'}
    <p class="small muted">Stock left = bought − used. Record use with a process entry (Feed / Medicine / Vitamin / Vaccine) on the lot.</p>`;
}

// ---------- events ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act, id = b.dataset.id, v = b.dataset.v;
  if (b.tagName === 'A') e.preventDefault();
  if (khetiClick(act, b) || calendarClick(act, b) || machinesClick(act, b) || millClick(act, b) || cutClick(act, b) || listClick(act, b) || creditClick(act, b)) return;
  switch (act) {
    case 'go': closeSheet(); go(b.dataset.view); break;
    case 'mic': if (listening) cancelListening(); else listen(); break;
    case 'cancelVoice': cancelListening(); break;
    case 'closeSheet': if (pendingAsk || !b.classList.contains('sheetbg') || !sheetBack()) closeSheet(); break;
    case 'sheetBack': if (!sheetBack()) closeSheet(); break;
    case 'askBtn': if (pendingAsk) resolveAsk(pendingAsk.buttons[+b.dataset.i].value); break;
    case 'askInputOk': {
      const raw = $('#askInput').value.trim();
      if (pendingAsk && pendingAsk.input && pendingAsk.input.text) { if (!raw && !pendingAsk.input.allowEmpty) { toast('Type a name'); return; } resolveAsk(raw); break; }
      const x = num(raw); if (x == null) { toast('Enter a number'); return; } resolveAsk(x); break;
    }
    case 'toastUndo': if (toastUndo) { (toastUndo.restore ? restoreRec : removeRec)(toastUndo.id); render(); $('#toast').classList.add('hidden'); toast(toastUndo.restore ? 'Restored' : 'Undone'); toastUndo = null; } break;
    case 'editPrice': openPriceSheet(); break;
    case 'savePrices': saveBreeds(readBreedPrices('bp')); saveFeedRateInputs(); { const pp = num($('[data-p=partsPrice]').value); if (pp != null) setSet('partsPrice', pp); } closeSheet(); render(); toast('Prices saved ✓'); break;
    case 'addBreed': {
      const keep = $('#onbForm') ? readBreedPrices('op') : $('#priceForm') ? readBreedPrices('bp') : $('#v-settings').contains(b) ? readBreedPrices('sp') : null;
      if (keep) saveBreeds(keep);
      const from = $('#lotForm') ? 'lot' : $('#onbForm') ? 'onb' : $('#priceForm') ? 'price' : 'settings';
      if (from === 'lot') { $$('#lotForm [data-lf]').forEach(el => { lotDraft[el.dataset.lf] = el.value; }); readLotMix(); }
      ask({ title: 'New chicken type', sub: 'For example Kadaknath, Australorp, Sonali', input: { text: true, placeholder: 'Name' },
        onAnswer: name => {
          const nb = addBreed(name);
          if (!nb) toast('That type already exists'); else toast(`Added ${nb.name} ✓ — set its prices`);
          if (from === 'lot') openLotForm(lotDraft);
          else if (from === 'onb') onboarding();
          else if (from === 'price') openPriceSheet();
          else renderSettings();
        } });
      break;
    }
    case 'lotBreedPick': $$('#lotForm [data-lf]').forEach(el => { lotDraft[el.dataset.lf] = el.value; }); lotDraft.breed = v; $$('[data-act=lotBreedPick]').forEach(c => c.classList.toggle('on', c.dataset.v === v)); break;
    case 'evGrade': readEventForm(); eventDraft.grade = v; renderEventForm(); break;
    case 'evBreed': readEventForm(); eventDraft.breed = v; renderEventForm(); break;
    case 'bsQuick': bsQuick(b.dataset.key, Number(b.dataset.days)); break;
    case 'syncNow': syncNow(true); setTimeout(() => view === 'settings' && renderSettings(), 300); break;
    case 'syncHelp': openSyncSetup(); break;
    case 'syncHelpFromOnb': { const nm = $('#onbForm [data-o=deviceName]').value.trim(); if (nm) db.meta.deviceName = nm; persist(); closeSheet(); go('settings'); openSyncSetup(); break; }
    case 'saveOnb': {
      const f = {}; $$('#onbForm [data-o]').forEach(el => { f[el.dataset.o] = el.value; });
      if (f.deviceName.trim()) db.meta.deviceName = f.deviceName.trim();
      if (f.userName && f.userName.trim()) db.meta.userName = f.userName.trim();
      saveBreeds(readBreedPrices('op'));
      persist(); render(); openLotForm(); break;
    }
    case 'newLot': openLotForm(); break;
    case 'editLot': openLotForm(Object.assign({}, lotById(id))); break;
    case 'saveLot': saveLotForm(); break;
    case 'lotFreePer50': $$('#lotForm [data-mix]').forEach(el => { const n = Math.round(num(el.value) || 0), fe = $(`#lotForm [data-mixfree="${el.dataset.mix}"]`); if (fe && n >= 50) fe.value = Math.floor(n / 50); }); readLotMix(); toast('🎁 1 free chick per 50 filled in — change it if different'); break;
    case 'deleteLot': deleteLot(id); break;
    case 'openArchive': openArchive(); break;
    case 'lotHist': openLot(id, v); break;
    case 'lotEntries': openLotEntries(id, v); break;
    case 'deleteEntry': deleteRec(id, () => openLotEntries(b.dataset.lot, v)); break;
    case 'toggleLot': toggleLot(id); renderView(view); break;
    case 'foldAll': db.meta.unfolded = openLotIds().some(x => activeLots().some(l => l.id === x)) ? [] : currentLotsFirst(activeLots()).slice(0, MAX_OPEN_LOTS).map(l => l.id); persist(); renderView(view); break;
    case 'dayDetail': case 'dayShift': openDay(b.dataset.d, id || null); break;
    case 'dayKind': openDayKind(b.dataset.d, v); break;
    case 'dayKindAdd': closeSheet(); { const h = homeSaleState(); if (v === 'cut') { openCutForm(null); break; } if (v === 'dead') { openEventForm({ type: 'dead', lotId: h.lotId }); break; }
      if (v === 'grain') { go('sell'); if (typeof sellDraft !== 'undefined' && sellDraft) { sellDraft.type = 'grain'; renderSell(); } break; }
      h.type = v === 'meat' ? 'meat' : 'live'; persist(); go('home'); renderHome(); window.scrollTo(0, 0); const k = $('#v-home [data-hsale=kg]'); if (k) k.focus(); } break;
    case 'shopDay': openShopDay(b.dataset.d); break;
    case 'editShopFromDay': { const fromSheet = $('#sheet h2') ? $('#sheet h2').textContent : ''; const d0 = (db.records[id] || {}).date; openShopEdit(id, /Shop|🏪/.test(fromSheet) ? () => openShopDay(d0) : null); break; }
    case 'restoreLot': { const l = db.records[id]; unarchiveLot(id); render(); openArchive(); toast(`Lot ${l.name} restored ✓`); break; }
    case 'openLot': openLot(id); break;
    case 'closeLot': closeLotFlow(id); break;
    case 'reopenLot': { const l = lotById(id); const c = Object.assign({}, l, { closed: false }); delete c.closedDate; put(c); render(); openLot(id); toast(`Lot ${l.name} reopened`); break; }
    case 'countCheck': startCountCheck(id, false); break;
    case 'sellLot': sellDraft = newSellDraft({ lotId: id, type: sellDraft && sellDraft.type }); closeSheet(); go('sell'); break;
    case 'goSellNew': sellDraft = newSellDraft(sellDraft && !sellDraft.id ? sellDraft : null); go('sell'); break;
    case 'sellType': sellDraft.type = v; if (v === 'meat' && !sellDraft.id && !(sellDraft.lotId && hasMeatOn(sellDraft.lotId, sellDraft.breed || lotBreeds(lotById(sellDraft.lotId) || { breed: 'broiler' })[0]))) { const m = meatLotFor(); if (m) { sellDraft.lotId = m.lot.id; sellDraft.breed = m.breed; } } sellAutoBirds(sellDraft); renderSell(); break;
    case 'sellLotPick': sellDraft.lotId = id; sellDraft.breed = null; sellAutoBirds(sellDraft); renderSell(); break;
    case 'sellGrade': sellDraft.grade = v; sellDraft.rate = ''; renderSell(); break;
    case 'sellBreed': sellDraft.breed = v; sellAutoBirds(sellDraft); renderSell(); break;
    case 'sellBirdsStep': sellDraft.birds = Math.max(0, (num(sellDraft.birds) || 0) + Number(b.dataset.d)); sellDraft.birdsManual = true; renderSell(); break;
    case 'sellBirdsSet': sellDraft.birds = Number(b.dataset.n); sellDraft.birdsManual = true; renderSell(); break;
    case 'saleBirds': if (curSaleCtx && pendingAsk) { const sl = curSaleCtx.sale; sl.birds = Math.max(0, (Number(sl.birds) || 0) + Number(b.dataset.d)); sl.birdsEst = false; confirmSale(sl, curSaleCtx.told, curSaleCtx.v, true); } break;
    case 'saleBirdsSet': if (curSaleCtx && pendingAsk) { const sl = curSaleCtx.sale; sl.birds = Number(b.dataset.n); sl.birdsEst = false; confirmSale(sl, curSaleCtx.told, curSaleCtx.v, true); } break;
    case 'saveSale': saveSaleForm(); break;
    case 'cancelEditSale': sellDraft = newSellDraft(); go('records'); break;
    case 'addEvent': openEventForm({ lotId: id || (activeLots().length === 1 ? activeLots()[0].id : ''), type: b.dataset.type || 'dead' }); break;
    case 'evType': readEventForm(); eventDraft.type = v; eventDraft.unit = PURCHASE_CATS[v] ? PURCHASE_CATS[v].units[0] : 'kg'; renderEventForm(); break;
    case 'evLot': readEventForm(); eventDraft.lotId = id; renderEventForm(); break;
    case 'saveEvent': saveEventForm(); break;
    case 'editRec': editRec(id); break;
    case 'deleteRec': deleteRec(id); break;
    case 'recKind': recFilter.kind = v; recFilter.limit = 150; renderRecords(); break;
    case 'recLot': recFilter.lot = id; recFilter.limit = 150; renderRecords(); break;
    case 'recMore': recFilter.limit += 300; renderRecords(); break;
    case 'showFlagged': recFilter = { kind: 'flag', lot: '', limit: 150 }; go('records'); break;
    case 'openReport': closeSheet(); goReport('profit'); break;
    case 'checkUpdates': checkForUpdates(true); break;
    case 'openMove': openMove(); break;
    case 'moveSync': syncNow(true).then(() => openMove()); break;
    case 'moveInstall': if (v) { toast('Downloading the new app…'); Android.installApk(updateBase() + v); } break;
    case 'moveCopy': shareText(setupCode()); break;
    case 'removeOld': Android.uninstallPackage(OLD_PKG); break;
    case 'pasteSetup': ask({ title: 'Paste the setup code', sub: 'Copied from the old app (starts with GRAMHISAB-SETUP:)', input: { text: true, placeholder: 'GRAMHISAB-SETUP:…' },
      onAnswer: t => setupFromText(t), onCancel: () => onboarding() }); break;
    case 'switchUser': openUserSwitch(false); break;
    case 'pickUser': db.meta.userName = v; persist(true); closeSheet(); render(); toast(`👤 Now entering as ${v}`); break;
    case 'pickUserNew': { const nm = ($('#newUser').value || '').trim(); if (!nm) { toast('Type a name'); return; } db.meta.userName = nm; persist(true); closeSheet(); render(); toast(`👤 Now entering as ${nm}`); break; }
    case 'logUser': recFilter.logUser = v; logAll = !!$('#fullLog'); renderLog(); break;
    case 'recUser': recFilter.user = v; renderRecords(); break;
    case 'installApk': installApkUpdate(); break;
    case 'openStock': closeSheet(); goReport('stock'); break;
    case 'repTab': reportTab = v; renderReports(); break;
    case 'repPeriod': reportPeriod = v; renderReports(); break;
    case 'shareReport': shareText(reportText()); break;
    case 'goBuyNew': buyDraft = null; go('buy'); break;
    case 'buyCat': readBuyForm(); buyDraft.category = v; buyDraft.unit = PURCHASE_CATS[v].units[0]; renderBuy(); break;
    case 'buyGrade': readBuyForm(); buyDraft.grade = v; renderBuy(); break;
    case 'buyLot': readBuyForm(); buyDraft.lotId = buyDraft.lotId === id ? '' : id; renderBuy(); break;
    case 'saveBuy': saveBuyForm(); break;
    case 'saveShop': saveShopForm(); break;
    case 'editShop': openShopEdit(id); break;
    case 'shopEditSave': saveShopEdit(); break;
    case 'cancelShopEdit': shopDraft = newShopDraft(shopDraft.date); renderShop(); break;
    case 'deleteShop': ask({ title: 'Delete this shop entry?', buttons: [{ label: '🗑 Delete', value: 'yes', cls: 'red' }, { label: 'Keep', value: 'no' }],
      onAnswer: a => { if (a === 'yes') { removeRec(id); shopEdit = null; if (shopDraft && shopDraft.id === id) shopDraft = newShopDraft(shopDraft.date); renderShop(); toast('Deleted', id, true); } else openShopEdit(id); } }); break;
    case 'shopTab': shopTab = v; renderShop(); break;
    case 'shopRange': openShopRange(b.dataset.from, b.dataset.to, b.dataset.label); break;
    case 'shopRangeDay': { const f = b.dataset.from, t2 = b.dataset.to, l = b.dataset.label; openShopDay(b.dataset.d); sheetBackFn = () => openShopRange(f, t2, l); break; }
    case 'shopDatePick': shopDateOpen = !shopDateOpen; $('#shopDateBox').classList.toggle('hidden', !shopDateOpen); break;
    case 'shopNoteToggle': shopNoteOpen = !shopNoteOpen; $('#shopNoteBox').classList.toggle('hidden', !shopNoteOpen); if (shopNoteOpen) $('#shopNoteBox input').focus(); break;
    case 'voiceHelp': cancelListening(); info('🎤 What can I say?', helpHtml(), '', false); break;
    case 'shopLessChicken': db.meta.shopLessChicken = !db.meta.shopLessChicken; persist(); renderShop(); break;
    case 'shareShop': shareText(shopReportText()); break;
    case 'goShop': goShop(); break;
    case 'shopMic': if (view !== 'shop') go('shop'); listen(); break;
    case 'homeShopSave': saveHomeShop(); break;
    case 'homeSaleSave': saveHomeSale(); break;
    case 'hsType': { const h = homeSaleState(); h.type = v; persist(); renderHome(); break; }   // the lot stays as picked: meat on hand is one pile for all lots
    case 'hsLot': { const h = homeSaleState(); h.lotId = v; h.keepLot = v; const l = lotById(v); if (l && !lotBreeds(l).includes(h.breed)) h.breed = lotBreeds(l)[0]; persist(); renderHome(); break; }
    case 'hsBreed': homeSaleState().breed = v; persist(); renderHome(); break;
    case 'cancelEditBuy': buyDraft = null; go('records'); break;
    case 'askLeft': sayLeft({}, false); break;
    case 'askSummary': saySummary({ period: 'today' }, false); break;
    case 'help': info('Voice commands', helpHtml(), '', false); break;
    case 'voiceSettings': Android.openVoiceSettings(); break;
    case 'setDefType': setSet('defaultType', v); renderSettings(); break;
    case 'settingsTab': settingsTab = v; renderSettings(); window.scrollTo(0, 0); break;
    case 'openFullLog': openFullLog(); break;
    case 'exportCsv': exportCsv(v); break;
    case 'exportSync': exportSync(); break;
    case 'importSync': importSync(); break;
    case 'shareSummary': shareSummary(); break;
  }
});
document.addEventListener('input', e => {
  const el = e.target;
  khetiInput(el);
  if (el.dataset.f && sellDraft) sellInput(el);
  if (el.dataset.b && buyDraft) buyInput(el);
  if (el.dataset.s && shopDraft) shopInput(el);
  if (el.dataset.hsale) { const hint = $('#hsaleHint'); if (hint) hint.textContent = homeSaleHint(); }
  if (el.dataset.lf && lotDraft) {
    lotDraft[el.dataset.lf] = el.value;
    if (el.dataset.lf === 'name') lotDraft.nameManual = true;
    if (el.dataset.lf === 'chicks') updateLotAutoName();
  }
  if ((el.dataset.mix || el.dataset.mixfree || el.dataset.mixrate) && lotDraft) { readLotMix(); updateLotAutoName(); }
  if (el.dataset.lf === 'chickCost' && lotDraft) { const ch = $('#lotCostHint'); if (ch) ch.textContent = lotCostHint(lotDraft); }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.bsp) { bsDateChanged(el); return; }
  if (khetiChange(el)) return;
  if (el.dataset.f && sellDraft) sellInput(el);
  if (el.dataset.b && buyDraft) buyInput(el);
  if (el.dataset.sp) { saveBreeds(readBreedPrices('sp')); renderHeader(); toast('Price saved ✓'); }
  if (el.dataset.fr && !$('#priceForm')) { saveFeedRateInputs(); toast('Grain rate saved ✓'); if (view === 'settings') renderSettings(); }
  if (el.dataset.growth) { const x = num(el.value); if (x > 0) { const g = growth(); g[el.dataset.growth] = x; setSet('growth', g); toast('Weight guide saved ✓'); } }
  if (el.dataset.set) {
    const x = num(el.value);
    if (x != null && x !== Number(getSet(el.dataset.set))) { setSet(el.dataset.set, x); renderHeader(); toast('Saved ✓'); }
  }
  if (el.dataset.meta) {
    const k = el.dataset.meta;
    db.meta[k] = el.type === 'checkbox' ? el.checked : el.value.trim();
    if (k === 'syncUrl' || k === 'syncKey') { db.meta.lastRev = 0; db.meta.syncError = ''; Object.values(db.records).forEach(r => { db.meta.pending[r.id] = 1; }); }
    if (k === 'deviceName' && !db.meta.deviceName) db.meta.deviceName = 'Phone';
    persist(); renderHeader();
    if (k === 'syncUrl' && db.meta.syncUrl) syncNow(true);
  }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.dataset.form === 'homeShop') { saveHomeShop(); return; }
  if (e.target.dataset.form === 'homeSale') { saveHomeSale(); return; }
  if (e.target.dataset.form === 'cmd') {
    const inp = e.target.querySelector('input'), t = inp.value.trim();
    if (!t) return;
    inp.value = ''; inp.blur();
    handleInput([t], 'text');
  }
});
$('#sheet').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'askInput') { e.preventDefault(); $('[data-act=askInputOk]').click(); } });

// ---------- Android lifecycle ----------
window.onBack = function () {
  if (listening) { cancelListening(); return true; }
  if (sheetOpen()) { if (pendingAsk || !sheetBack()) closeSheet(); return true; }
  if (view !== SECTIONS[section].home) { go(SECTIONS[section].home); return true; }
  return false;
};
window.onAppPause = () => { persist(true); stopSpeaking(); };
let lastDay = today();
window.onAppResume = () => {
  setTimeout(checkClipboardSetup, 600);
  if (today() !== lastDay) { lastDay = today(); render(); }
  scheduleSync(300);
  if (!db.meta.lastUpdateCheck || Date.now() - db.meta.lastUpdateCheck > 3 * 3600 * 1000) checkForUpdates(false);
};

// ---------- keyboard: keep the field you tapped (and its Save) in view ----------
let fullH = window.innerHeight;
function kbdFit(el) {
  if (!el || !el.isConnected) return;
  const box = el.closest('.hsale') || el;               // quick sale: show the inputs and the Save button together
  const r = box.getBoundingClientRect(), vh = window.innerHeight, top = $('#top') ? $('#top').getBoundingClientRect().bottom : 0;
  if (r.top >= top + 4 && r.bottom <= vh - 8) return;   // already fully visible
  box.scrollIntoView({ block: box === el || r.height > vh - top ? 'center' : 'end', behavior: 'smooth' });
}
const isField = el => el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea');
document.addEventListener('focusin', e => { if (isField(e.target)) { setTimeout(() => kbdFit(e.target), 350); setTimeout(() => kbdFit(e.target), 700); } });
window.addEventListener('orientationchange', () => { fullH = 0; });
window.addEventListener('resize', () => {
  const h = window.innerHeight;
  if (h > fullH || !isField(document.activeElement)) fullH = Math.max(h, isField(document.activeElement) ? fullH : 0);
  const open = h < fullH * 0.8;                          // the keyboard took the bottom of the screen
  document.body.classList.toggle('kbd', open);
  if (open && isField(document.activeElement)) setTimeout(() => kbdFit(document.activeElement), 60);
});

// ---------- start ----------
loadDb();
setSection(openSectionPref());
go(SECTIONS[section].home);
renderHeader();
if (!Object.keys(db.records).length) { onboarding(); setTimeout(checkClipboardSetup, 1200); }
else if (!db.meta.userName) setTimeout(() => openUserSwitch(true), 600);
if (db.meta.syncUrl) scheduleSync(800);
startUpdater();
setInterval(() => { if (db.meta.syncUrl && !document.hidden) syncNow(false); }, 120000);
setInterval(() => { if (today() !== lastDay) { lastDay = today(); render(); } }, 60000);
