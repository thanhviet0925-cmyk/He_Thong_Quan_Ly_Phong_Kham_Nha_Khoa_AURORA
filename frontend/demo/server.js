/* CHẠY THỬ GIAO DIỆN KHÔNG CẦN CƠ SỞ DỮ LIỆU: node demo/server.js  ->  http://localhost:3100
   KHÔNG phải backend thật: cùng hợp đồng API nhưng dữ liệu nằm trong bộ nhớ (tắt là mất), quy tắc nghiệp vụ làm sơ lược.
   Backend thật (Node + Express + PostgreSQL) nằm ở thư mục backend. Mật khẩu mọi tài khoản mẫu: 123456. */
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const FE = path.join(__dirname, '..');
const SEED = require('./seed-data');   // dữ liệu mẫu của chế độ demo (bản thật: nằm trong PostgreSQL)
const baseCatalog = () => ({ clinic: { ...SEED.clinic }, highlights: SEED.highlights.map((h) => ({ ...h })), services: SEED.services.map((v) => ({ ...v, active: true })),
  doctors: SEED.doctors.map((d) => ({ ...d, photo: d.photo ? 'doctor/' + d.photo : '', introShort: '', active: true })) });
const ls = {}; const ctx = { localStorage: { getItem: (k) => ls[k] || null, setItem: (k, v) => { ls[k] = v; }, removeItem: (k) => { delete ls[k]; } }, console, Date, Math, JSON };
vm.createContext(ctx);
ctx.SEEDCAT = baseCatalog();
vm.runInContext(fs.readFileSync(path.join(FE, 'assets/js/data.js'), 'utf8') + '\napplyCatalog(SEEDCAT);\n' + fs.readFileSync(path.join(__dirname, 'seed-store.js'), 'utf8') + ';this.X={Store,Chat,Leave,Accounts,DOCTORS,SERVICES}', ctx);
const { Store, Chat, Leave, Accounts, DOCTORS, SERVICES } = ctx.X;
const appts = Store.all().map((a) => ({ ...a })); const chat = JSON.parse(JSON.stringify(Chat.all())); const leaves = Leave.all().map((l) => ({ ...l }));
const accounts = Accounts.all().map((a) => ({ ...a })); const sched = {}; const reads = {}; const profiles = {}; const over = { doctors: {}, services: {} };
const catalogNow = () => { const c = baseCatalog(); c.doctors.forEach((d) => Object.assign(d, over.doctors[d.id] || {})); c.services.forEach((v) => Object.assign(v, over.services[v.code] || {})); return c; };
const pidOf = (n) => { const a = accounts.find((x) => x.name === n); return a ? accounts.indexOf(a) + 1 : 900 + n.length; };
const wdIdx = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
DOCTORS.forEach((d) => { const w = {}; wdIdx.forEach((n) => { const x = d.schedule.find((s) => s.day === n); w[n] = { m: !!x && x.shift.includes('Sáng'), a: !!x && x.shift.includes('Chiều') }; }); sched[d.id] = { week: w, weeks: {} }; });
const tokenOf = (u) => Buffer.from(JSON.stringify(u)).toString('base64');
const userOf = (req) => { const h = req.headers.authorization || ''; try { return JSON.parse(Buffer.from(h.slice(7), 'base64').toString()); } catch (e) { return null; } };
const HOLD = ['Đã xác nhận', 'Chờ duyệt hủy'];
function snapshot(u) {
  const out = { catalog: catalogNow(), schedules: sched, leaves: [], appts: [], busy: [], chat: {}, accounts: [], reads, profiles: {} };
  if (!u) return out;
  const hold = appts.filter((a) => HOLD.includes(a.status));
  out.busy = hold.map((a) => ({ id: a.id, doctor: a.doctor, date: a.date, start: a.start, end: a.end }));
  out.leaves = leaves.filter((l) => u.role === 'admin' || l.status === 'Đã duyệt' || l.doctor === u.name).map((l) => ({ ...l, id: l.id }));
  if (u.role === 'admin') { out.appts = appts; out.accounts = accounts.map(({ password, ...r }) => r); Object.keys(chat).forEach((n) => { out.chat[n] = { ...chat[n], patientId: pidOf(n) }; }); }
  else if (u.role === 'doctor') { const mine = appts.filter((a) => a.doctor === u.name), names = new Set(mine.map((a) => a.patient)); out.appts = appts.filter((a) => a.doctor === u.name || (names.has(a.patient) && a.status === 'Hoàn thành')); }
  else { out.appts = appts.filter((a) => a.patient === u.name); out.chat[u.name] = chat[u.name] || (chat[u.name] = { handoff: false, unread: false, msgs: [{ from: 'bot', text: 'Xin chào! Mình là trợ lý Nha Khoa AURORA.', t: Date.now() }] }); out.profiles[u.name] = Object.assign({ name: u.name, email: u.email, phone: '0905123456' }, profiles[u.name] || {}); }
  return out;
}
const byCode = (c) => appts.find((a) => a.id === c);
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function route(req, body, u) {
  const m = req.method, p = req.url.split('?')[0].replace(/^\/api/, ''); let r;
  const fail = (s, e) => ({ s, d: { error: e } }), ok = (d) => ({ s: 200, d: d || { ok: true } });
  if (p === '/snapshot') return ok(snapshot(u));
  if (p === '/auth/login') { const a = accounts.find((x) => x.email === body.email && x.password === body.password); if (!a) return fail(401, 'Email hoặc mật khẩu không đúng.'); if (a.locked) return fail(403, 'Tài khoản đang bị khóa.');
    const doc = DOCTORS.find((d) => d.name === a.name); const user = { id: accounts.indexOf(a) + 1, name: a.name, role: a.role, email: a.email, doctorId: a.role === 'doctor' && doc ? doc.id : null }; return ok({ token: tokenOf(user), user }); }
  if (p === '/auth/register') { if (accounts.find((x) => x.email === body.email)) return fail(409, 'Email này đã được đăng ký.'); accounts.push({ email: body.email, password: body.password, role: 'patient', name: body.fullName, phone: body.phone, locked: false }); return ok(); }
  if (p === '/auth/forgot') { const a = accounts.find((x) => x.email === body.email); if (!a) return fail(404, 'Không tìm thấy tài khoản với email này.'); a.password = body.newPassword; return ok(); }
  if (!u) return fail(401, 'Bạn chưa đăng nhập.');
  if (m === 'POST' && p === '/appointments') {
    const doc = DOCTORS.find((d) => d.id === body.doctorId), sv = SERVICES.find((s) => s.code === body.serviceCode); const end = body.start + sv.min;
    if (appts.some((a) => HOLD.includes(a.status) && a.doctor === doc.name && a.date === body.date && body.start < a.end && a.start < end)) return fail(409, 'Khung giờ này vừa có người đặt trước. Vui lòng chọn giờ khác.');
    const id = 'LH-' + (1000 + appts.length + 1); appts.push({ id, patientId: u.id, patient: u.role === 'admin' ? body.patientName : u.name, phone: body.phone || '', doctor: doc.name, doctorId: doc.id, svc: sv.code, svcName: sv.name, date: body.date, start: body.start, end, status: 'Đã xác nhận', source: u.role === 'admin' ? 'phone' : 'online', note: body.note || '', reason: '', created: iso(new Date()), updated: Date.now() }); return ok({ ok: true, id }); }
  let mm = p.match(/^\/appointments\/([^/]+)\/(\w[\w-]*)$/);
  if (m === 'POST' && mm) { const a = byCode(mm[1]); if (!a) return fail(404, 'Không tìm thấy lịch hẹn.'); a.updated = Date.now();
    switch (mm[2]) {
      case 'start': a.startedAt = Date.now(); break;
      case 'complete': if (!body.diagnosis) return fail(400, 'Vui lòng nhập chẩn đoán.'); Object.assign(a, { status: 'Hoàn thành', diagnosis: body.diagnosis, treatment: body.treatment, advice: body.advice, revisit: body.revisit, fee: body.fee || 0, paid: false }); break;
      case 'pay': Object.assign(a, { paid: true, payMethod: body.method, paidAt: Date.now() }); if (body.amount !== undefined) a.fee = body.amount; break;
      case 'cancel-request': if (!body.reason) return fail(400, 'Vui lòng ghi lý do hủy.'); Object.assign(a, { status: 'Chờ duyệt hủy', reason: body.reason }); break;
      case 'cancel-approve': Object.assign(a, { status: 'Đã hủy', cancelBy: 'patient', cancelApproved: true }); break;
      case 'cancel-deny': Object.assign(a, { status: 'Đã xác nhận', cancelDenied: true }); break;
      case 'cancel': Object.assign(a, { status: 'Đã hủy', cancelBy: 'admin', reason: body.reason }); break;
      case 'reschedule': { const len = a.end - a.start; if (appts.some((x) => x.id !== a.id && HOLD.includes(x.status) && x.doctor === a.doctor && x.date === body.date && body.start < x.start + len && x.start < body.start + len)) return fail(409, 'Khung giờ này đã có lịch.'); a.moved = { from: { date: a.date, start: a.start }, by: u.role === 'admin' ? 'admin' : 'patient', why: body.why, at: Date.now() }; a.movedCount = (a.movedCount || 0) + 1; a.date = body.date; a.start = body.start; a.end = body.start + len; break; }
    } return ok(); }
  if (m === 'POST' && p === '/chat/send') { const c = chat[u.name] || (chat[u.name] = { handoff: false, unread: false, msgs: [] }); c.msgs.push({ from: 'patient', text: body.text, t: Date.now() });
    if (c.handoff) c.unread = true; else if (/đau|sưng|thuốc/i.test(body.text)) { c.handoff = true; c.unread = true; c.msgs.push({ from: 'bot', text: 'Mình đã chuyển cho nhân viên.', t: Date.now() }); } else c.msgs.push({ from: 'bot', text: 'Phòng khám làm việc Thứ 2 - Thứ 7.', t: Date.now() }); return ok(); }
  if (m === 'DELETE' && p === '/chat/mine') { delete chat[u.name]; return ok(); }
  mm = p.match(/^\/admin\/chat\/(\d+)$/); if (mm) { const n = Object.keys(chat).find((x) => pidOf(x) === +mm[1]); if (!n) return fail(404, 'x'); if (m === 'GET') { chat[n].unread = false; return ok(chat[n].msgs); } chat[n].msgs.push({ from: 'staff', text: body.text, t: Date.now() }); chat[n].handoff = true; chat[n].unread = false; return ok(); }
  if (m === 'POST' && p === '/leaves') { const l = { id: 'NP-' + String(leaves.length + 1).padStart(3, '0'), doctor: u.name, date: body.date, shift: body.shift, type: body.type, reason: body.reason, status: 'Chờ duyệt', created: Date.now(), by: 'doctor' }; leaves.push(l); return ok(); }
  mm = p.match(/^\/leaves\/([^/]+)(\/decide)?$/); if (mm) { const l = leaves.find((x) => x.id === mm[1]); if (!l) return fail(404, 'x'); if (m === 'DELETE') { leaves.splice(leaves.indexOf(l), 1); return ok(); } Object.assign(l, { status: body.status, note: body.note, decided: Date.now() }); return ok({ ok: true, affected: [] }); }
  mm = p.match(/^\/schedule\/(\w+)(\/default)?$/); if (m === 'PUT' && mm) { const d = DOCTORS.find((x) => x.id === mm[1]); const w = {}; wdIdx.forEach((n, i) => { w[n] = body.grid[i + 1]; }); if (mm[2]) sched[d.id].week = w; else sched[d.id].weeks[body.week] = w; return ok(); }
  if (m === 'POST' && p === '/notif/read') { body.keys.forEach((k) => { reads[k] = true; }); return ok(); }
  if (m === 'PUT' && p === '/profile') { profiles[u.name] = { ...body }; const a = accounts.find((x) => x.email === u.email); if (a) a.name = body.name; appts.forEach((x) => { if (x.patient === u.name) x.patient = body.name; }); return ok({ ok: true, name: body.name }); }
  if (m === 'PUT' && p === '/doctor/profile') return ok();
  mm = p.match(/^\/admin\/(doctors|services)\/(\w+)$/); if (m === 'PATCH' && mm) { over[mm[1]][mm[2]] = { ...(over[mm[1]][mm[2]] || {}), ...(body.active !== undefined ? { active: body.active } : {}), ...(body.priceText ? { price: body.priceText } : {}) }; return ok(); }
  if (m === 'POST' && p === '/admin/accounts') { accounts.push({ ...body, locked: false }); return ok(); }
  mm = p.match(/^\/admin\/accounts\/([^/]+)(\/reset-password)?$/); if (mm) { const a = accounts.find((x) => x.email === decodeURIComponent(mm[1])); if (!a) return fail(404, 'x'); if (mm[2]) a.password = body.password; else a.locked = !!body.locked; return ok(); }
  return fail(404, 'Không có API này: ' + m + ' ' + p);
}
http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { let body = {}; try { body = JSON.parse(b || '{}'); } catch (e) {} const r = route(req, body, userOf(req)); res.writeHead(r.s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r.d)); }); return; }
  let f = path.join(FE, decodeURIComponent(req.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'dang-nhap.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
  const t = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': t }); fs.createReadStream(f).pipe(res);
}).listen(3100, () => console.log('Chạy thử tại http://localhost:3100  (minhanh@gmail.com, bs.an@gmail.com, admin@gmail.com — mật khẩu 123456)'));
