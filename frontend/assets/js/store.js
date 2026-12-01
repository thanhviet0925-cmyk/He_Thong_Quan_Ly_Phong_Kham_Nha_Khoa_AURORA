/* Kho dữ liệu dùng chung cho các trang — BẢN KẾT NỐI CƠ SỞ DỮ LIỆU.
   Các trang giữ nguyên cách gọi cũ (Store.book, Leave.add, Chat.add ...), nhưng dữ liệu không còn nằm trong localStorage:
   - Khi tải trang: lấy gói dữ liệu theo vai trò từ GET /api/snapshot vào biến DB (bộ nhớ).
   - Mỗi thao tác ghi: gọi API tương ứng (máy chủ kiểm tra quyền + quy tắc + chống trùng giờ), thành công thì tải lại gói dữ liệu.
   Muốn viết trang mới theo kiểu hiện đại, dùng API.call(...) với async/await thay cho các hàm đồng bộ bên dưới. */
const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const STATUS = { PENDING: 'Chờ xác nhận', OK: 'Đã xác nhận', DONE: 'Hoàn thành', CANCEL: 'Đã hủy', REJECT: 'Đã từ chối', CANCEL_WAIT: 'Chờ duyệt hủy' };
const HOLD = [STATUS.PENDING, STATUS.OK, STATUS.CANCEL_WAIT];   // các trạng thái đang giữ chỗ
const SESSIONS = [[420, 690], [780, 1050]];                      // ca sáng 07:00-11:30, ca chiều 13:00-17:30
const STEP = 15;                                                 // bước giờ hẹn (phút)
const DAYS6 = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const WD = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const dateVN = (s) => { const d = parseISO(s); return WD[d.getDay()] + ', ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
const shortVN = (s) => { const d = parseISO(s); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); };
const dayAt = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
const addDays = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); while (d.getDay() === 0) d.setDate(d.getDate() + 1); return iso(d); };
const overlaps = (aS, aE, bS, bE) => aS < bE && bS < aE;         // [aS,aE) giao [bS,bE)
const mondayOf = (s) => { const d = parseISO(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
const shiftISO = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
const docByName = (n) => DOCTORS.find((d) => d.name === n);

/* ---------- Bộ nhớ đệm dữ liệu từ máy chủ ---------- */
const DB = { catalog: {}, schedules: {}, leaves: [], appts: [], busy: [], chat: {}, accounts: [], reads: {}, profiles: {}, perms: [] };
const Sync = {
  load() { const r = API.sync('GET', '/snapshot'); if (r.ok) { Object.assign(DB, r.data); Catalog.apply(); } return r; },
  async refresh() { try { Object.assign(DB, await API.call('GET', '/snapshot')); Catalog.apply(); } catch (e) {} }   // làm mới nền (chat)
};
/* Gọi API ghi dữ liệu: lỗi thì báo cho người dùng; thành công thì tải lại dữ liệu. Trả về {ok, data, error}. */
function act(method, url, body, quiet) {
  const r = API.sync(method, url, body);
  if (!r.ok && !quiet && r.status !== 401) alert(r.error);
  if (r.ok) Sync.load();
  return r;
}

/* Bảo vệ trang: chưa đăng nhập hoặc vào nhầm khu vực thì chuyển về trang phù hợp */
(function guard() {
  const m = location.pathname.match(/\/(benh-nhan|bac-si|admin)\/[^/]*$/); if (!m) return;
  const folder = { 'benh-nhan': 'patient', 'bac-si': 'doctor', admin: 'admin' }[m[1]], home = { patient: 'benh-nhan/trang-chu.html', doctor: 'bac-si/trang-chu.html', admin: 'admin/tong-quan.html' };
  let u = null; try { u = JSON.parse(sessionStorage.getItem('user')); } catch (e) {}
  if (!API.token() || !u) return API.expired();
  if (u.role !== folder) location.replace('../' + home[u.role]);
})();

/* ---------- Danh mục: bác sĩ / dịch vụ (toàn bộ lấy từ cơ sở dữ liệu qua snapshot, đổ vào DOCTORS/SERVICES/CLINIC bằng applyCatalog ở data.js) ---------- */
const Catalog = {
  apply() { applyCatalog(DB.catalog); },
  patch(kind, id, p) {
    if (kind === 'doctors') act('PATCH', '/admin/doctors/' + id, { active: p.active });
    else act('PATCH', '/admin/services/' + id, p.price !== undefined ? { priceText: p.price, priceFrom: (String(p.price).match(/[\d.]+/) || ['0'])[0].replace(/\./g, '') } : { active: p.active });
  }
};
const activeDoctors = () => DOCTORS.filter((d) => d.active !== false);
const activeServices = () => SERVICES.filter((s) => s.active !== false);

/* ---------- Cài đặt phòng khám (cố định; muốn sửa được thì thêm bảng settings) ---------- */
const Settings = {
  get() { return { name: CLINIC.name, hotline: CLINIC.phone, address: CLINIC.address, email: CLINIC.email, open: '07:00', close: '17:30', cancelHours: 12, autoConfirm: true }; }
};

/* ---------- Đơn nghỉ phép / nghỉ đột xuất của bác sĩ (admin duyệt) ---------- */
const LEAVE = { WAIT: 'Chờ duyệt', OK: 'Đã duyệt', NO: 'Từ chối' };
const Leave = {
  all() { return DB.leaves; },
  forDoctor(name) { return DB.leaves.filter((x) => x.doctor === name).sort((a, b) => b.date.localeCompare(a.date)); },
  add(o) { const r = act('POST', '/leaves', { type: o.type, date: o.date, shift: o.shift || 'all', reason: o.reason }); return r.ok ? DB.leaves.filter((x) => x.doctor === o.doctor).sort((a, b) => b.created - a.created)[0] : null; },
  set(id, patch) { act('POST', '/leaves/' + id + '/decide', { status: patch.status, note: patch.note }); return DB.leaves.find((y) => y.id === id); },
  remove(id) { act('DELETE', '/leaves/' + id); },
  /* ca (m: sáng, a: chiều) của bác sĩ ngày đó đã được duyệt nghỉ chưa */
  covers(docName, date, k) { return DB.leaves.some((x) => x.doctor === docName && x.date === date && x.status === LEAVE.OK && (x.shift === 'all' || x.shift === k)); },
  /* lịch hẹn đang giữ chỗ nằm trong ca nghỉ */
  affected(docName, date, shift) {
    return Store.all().filter((a) => a.doctor === docName && a.date === date && HOLD.includes(a.status) && (shift === 'all' || (shift === 'm' ? a.start < 720 : a.start >= 720)));
  }
};
const SHIFT_LABEL = { all: 'Cả ngày', m: 'Ca sáng (07:00 - 11:30)', a: 'Ca chiều (13:00 - 17:30)' };

/* ---------- Lịch làm việc của bác sĩ: mẫu theo tuần (điều chỉnh từng tuần; tuần đã qua bị khóa — máy chủ cũng kiểm tra) ---------- */
const gridOf = (w) => { const g = {}; DAYS6.forEach((d, i) => { g[i + 1] = { m: !!(w[d] && w[d].m), a: !!(w[d] && w[d].a) }; }); return g; };
const Sched = {
  all() { return DB.schedules; },
  template(doc) {        // ca mặc định lặp lại hằng tuần
    const o = DB.schedules[doc.id]; if (o && o.week) return o.week;
    const w = {}; DAYS6.forEach((d) => { w[d] = { m: false, a: false }; }); return w;
  },
  week(doc, monday) {    // { 'Thứ 2': {m:true,a:false}, ... } của tuần bắt đầu từ `monday` (không truyền = mẫu mặc định)
    const o = DB.schedules[doc.id];
    if (monday && o && o.weeks && o.weeks[monday]) return o.weeks[monday];
    return this.template(doc);
  },
  isCustom(doc, monday) { const o = DB.schedules[doc.id]; return !!(o && o.weeks && o.weeks[monday]); },
  weekLocked(monday) { return shiftISO(monday, 6) < iso(new Date()); },      // tuần đã qua hoàn toàn
  dayLocked(date) { return date < iso(new Date()); },                       // ngày đã qua
  saveWeek(doc, monday, w) { act('PUT', '/schedule/' + doc.id, { week: monday, grid: gridOf(w) }); },
  resetWeek() {},
  saveTemplate(doc, w) { act('PUT', '/schedule/' + doc.id + '/default', { grid: gridOf(w) }); },
  shiftsOn(doc, date) {  // các ca làm việc trong ngày: [[bắt đầu, kết thúc], ...] (đã trừ ca nghỉ được duyệt)
    const dt = parseISO(date); if (dt.getDay() === 0) return [];
    const w = this.week(doc, mondayOf(date))[WD[dt.getDay()]] || {}; const out = [];
    if (w.m && !Leave.covers(doc.name, date, 'm')) out.push(SESSIONS[0]);
    if (w.a && !Leave.covers(doc.name, date, 'a')) out.push(SESSIONS[1]);
    return out;
  },
  workDays(doc) { const w = this.template(doc); return DAYS6.filter((d) => w[d].m || w[d].a); }
};

/* ---------- Lịch hẹn ---------- */
const PENDING_FEE = {};   // chi phí do admin sửa ở trang Thanh toán, gửi kèm khi bấm thu tiền
const Store = {
  all() { return DB.appts; },
  byId(id) { return DB.appts.find((x) => x.id === id); },
  reset() {},
  /* giờ bận của bác sĩ (từ máy chủ: mọi lịch đang giữ chỗ, ẩn danh) */
  busy(docName, date, ignoreId) { return DB.busy.filter((b) => b.doctor === docName && b.date === date && b.id !== ignoreId).map((b) => [b.start, b.end]); },
  /* giờ hẹn: nằm trong ca làm việc của bác sĩ ngày đó, đủ thời lượng dịch vụ và không chồng lịch nào.
     Đây chỉ là gợi ý hiển thị — người quyết định cuối cùng là máy chủ khi đặt (transaction + khóa dòng bác sĩ). */
  slots(docName, date, minutes, ignoreId) {
    const doc = docByName(docName), busy = this.busy(docName, date, ignoreId).sort((x, y) => x[0] - y[0]);
    const now = new Date(), isToday = iso(now) === date, nowMin = now.getHours() * 60 + now.getMinutes(), out = [];
    Sched.shiftsOn(doc, date).forEach(([s, e]) => {
      let t = s;
      while (t + minutes <= e) {
        const b = busy.find(([bs, be]) => overlaps(t, t + minutes, bs, be));
        if (b) { const bs = Math.max(b[0], s), be = Math.min(Math.max(...busy.filter(([x, y]) => x <= b[1] && y >= b[0]).map((z) => z[1])), e); out.push({ start: bs, end: be, free: false, busy: true, session: s < 720 ? 'sang' : 'chieu' }); t = Math.max(t + 1, be); continue; }
        out.push({ start: t, end: t + minutes, free: !(isToday && t <= nowMin), session: s < 720 ? 'sang' : 'chieu' });
        t += minutes;
      }
    });
    return out;
  },
  worksOn(docName, date) { return Sched.shiftsOn(docByName(docName), date).length > 0; },
  fitsShift(docName, date, start, end) { return Sched.shiftsOn(docByName(docName), date).some(([s, e]) => start >= s && end <= e); },
  nextAvailable(docName, from, minutes) {   // ngày gần nhất (từ `from`) còn ít nhất một giờ trống
    for (let i = 0; i < 90; i++) { const d = shiftISO(from, i); if (this.slots(docName, d, minutes).some((x) => x.free)) return d; }
    return from;
  },
  nextWorkday(docName, from) { for (let i = 0; i < 30; i++) { const d = shiftISO(from, i); if (this.worksOn(docName, d)) return d; } return from; },
  /* đặt lịch: máy chủ kiểm tra lần cuối trong transaction; trả {ok, appt} hoặc {ok:false, error} */
  book(a) {
    const doc = docByName(a.doctor);
    const r = API.sync('POST', '/appointments', { doctorId: doc && doc.id, serviceCode: a.svc, date: a.date, start: a.start, note: a.note || '', patientName: a.patient, phone: a.phone });
    if (!r.ok) return { ok: false, error: r.error };
    Sync.load(); return { ok: true, appt: this.byId(r.data.id) || { id: r.data.id } };
  },
  /* Cập nhật tổng quát — dịch sang đúng API theo nội dung thay đổi */
  update(id, patch) {
    const a = this.byId(id);
    if (patch.startedAt) act('POST', '/appointments/' + id + '/start');
    else if (patch.status === STATUS.DONE) act('POST', '/appointments/' + id + '/complete', { diagnosis: patch.diagnosis, treatment: patch.treatment, advice: patch.advice, revisit: patch.revisit, fee: patch.fee });
    else if (patch.status === STATUS.CANCEL && patch.cancelBy === 'admin') act('POST', '/appointments/' + id + '/cancel', { reason: patch.reason });
    else if (patch.fee !== undefined) { PENDING_FEE[id] = patch.fee; if (a) a.fee = patch.fee; }
    return this.byId(id) || a;
  },
  requestCancel(id, reason) { act('POST', '/appointments/' + id + '/cancel-request', { reason }); return this.byId(id); },
  approveCancel(id) { act('POST', '/appointments/' + id + '/cancel-approve'); return this.byId(id); },   // admin chấp nhận hủy
  denyCancel(id) { act('POST', '/appointments/' + id + '/cancel-deny'); return this.byId(id); },         // admin từ chối hủy
  /* đổi lịch: giữ dịch vụ + bác sĩ, chọn lại ngày giờ; by = 'patient' | 'admin' */
  reschedule(id, date, start, by, why) {
    const r = API.sync('POST', '/appointments/' + id + '/reschedule', { date, start, why: why || '' });
    if (!r.ok) return { ok: false, error: r.error };
    Sync.load(); return { ok: true };
  },
  /* thanh toán: bác sĩ nhập chi phí khi hoàn thành khám, admin thu tiền */
  feeOf(code) { const m = (SERVICE_BY_CODE[code] || { price: '0' }).price.match(/[\d.]+/); return m ? parseInt(m[0].replace(/\./g, ''), 10) : 0; },
  pay(id, method) { act('POST', '/appointments/' + id + '/pay', { method, amount: PENDING_FEE[id] }); delete PENDING_FEE[id]; return this.byId(id); },
  me() { try { return JSON.parse(sessionStorage.getItem('user')); } catch (e) { return null; } },
  hoursUntil(a) { const d = parseISO(a.date); d.setMinutes(a.start); return (d - new Date()) / 36e5; }
};
const money = (n) => (Number(n) || 0).toLocaleString('vi-VN') + 'đ';
const timeRange = (a) => hhmm(a.start) + ' - ' + hhmm(a.end);
const badgeOf = (st) => ({ [STATUS.OK]: 'badge-ok', [STATUS.DONE]: 'badge-blue', [STATUS.PENDING]: 'badge-warn', [STATUS.CANCEL_WAIT]: 'badge-warn', [STATUS.CANCEL]: 'badge-bad', [STATUS.REJECT]: 'badge-bad' }[st] || 'badge-blue');

/* ---------- Tài khoản (chỉ admin nhận được danh sách; mật khẩu KHÔNG bao giờ về trình duyệt) ---------- */
/* ---------- Phân quyền quản trị: danh sách quyền của người đang đăng nhập do MÁY CHỦ trả về trong snapshot ----------
   Giao diện chỉ dùng để ẩn menu / chuyển trang cho gọn; lớp bảo vệ thật nằm ở máy chủ (API trả 403 nếu thiếu quyền). */
const Perm = {
  has(code) { return !code || (DB.perms || []).includes(code); },
  list() { return API.sync('GET', '/admin/permissions'); },
  save(email, perms) { return act('PUT', '/admin/permissions/' + encodeURIComponent(email), { perms }); },
  saveRole(role, perms) { return act('PUT', '/admin/role-permissions/' + encodeURIComponent(role), { perms }); }
};

const Accounts = {
  all() { return DB.accounts; },
  find(email) { const e = String(email || '').trim().toLowerCase(); return DB.accounts.find((a) => a.email.toLowerCase() === e); },
  add(acc) { return act('POST', '/admin/accounts', acc); },
  patch(email, p) {
    if (p.locked !== undefined) act('PATCH', '/admin/accounts/' + encodeURIComponent(email), { locked: p.locked });
    if (p.password) act('POST', '/admin/accounts/' + encodeURIComponent(email) + '/reset-password', { password: p.password });
  }
};

/* ---------- Chat box: trợ lý tự động chạy ở MÁY CHỦ; trang chỉ gửi tin và đọc lại cuộc trò chuyện ---------- */
const Chat = {
  all() { return DB.chat; },
  conv(name) { return DB.chat[name] || { handoff: false, unread: false, msgs: [] }; },
  add(name, from, text) {
    if (from === 'patient') act('POST', '/chat/send', { text }, true);                                  // máy chủ tự thêm câu trả lời của bot / chuyển nhân viên
    else if (from === 'staff') { const c = DB.chat[name]; if (c && c.patientId) act('POST', '/admin/chat/' + c.patientId, { text }); }
    /* from === 'bot': do máy chủ tạo, bỏ qua */
  },
  system() {},
  markRead(name) { const c = DB.chat[name]; if (c && c.patientId) { API.sync('GET', '/admin/chat/' + c.patientId); c.unread = false; } },
  clear() { act('DELETE', '/chat/mine'); }
};
if (/chat-box\.html$/.test(location.pathname)) setInterval(Sync.refresh, 3000);   // nhận tin mới (polling 3 giây)

/* ---------- Thông báo cho bác sĩ (tạo từ lịch hẹn) ---------- */
const Notif = {
  KEY: 'sk_notif_read_v1',
  forDoctor(docName) {
    const read = DB.reads, items = [], doc = docByName(docName), today = dayAt(0), tmr = shiftISO(today, 1);
    const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
    const mine = Store.all().filter((a) => a.doctor === docName);
    const stamp = (a) => a.updated || Date.parse((a.created || a.date) + 'T08:00:00') || 0;
    const live = (a) => [STATUS.OK, STATUS.PENDING].includes(a.status);
    /* lịch làm việc hôm nay / ngày mai */
    [[today, 'Hôm nay'], [tmr, 'Ngày mai']].forEach(([d, lb]) => {
      const sh = doc ? Sched.shiftsOn(doc, d) : [];
      const n = mine.filter((a) => a.date === d && (live(a) || a.status === STATUS.DONE)).length;
      if (sh.length) items.push({ id: 'work:' + d, ts: Date.parse(d + 'T06:00:00'), icon: 'cal', title: lb + ' bạn có lịch làm việc', text: sh.map(([s, e]) => (s < 720 ? 'Ca sáng ' : 'Ca chiều ') + hhmm(s) + ' - ' + hhmm(e)).join(' · ') + ' · ' + n + ' lịch hẹn.', href: 'lich-lam-viec.html' });
    });
    /* sắp đến giờ khám hôm nay */
    mine.filter((a) => a.date === today && live(a) && a.end > nowMin).sort((x, y) => x.start - y.start).slice(0, 3).forEach((a) => {
      const m = a.start - nowMin;
      items.push({ id: 'soon:' + a.id, ts: Date.now() - m * 1000, icon: 'bell', title: m > 0 ? 'Sắp đến giờ khám (' + (m >= 60 ? Math.floor(m / 60) + ' giờ ' + (m % 60) + ' phút' : m + ' phút') + ' nữa)' : 'Đang đến giờ khám', text: a.patient + ' · ' + a.svcName + ' lúc ' + hhmm(a.start) + ' - ' + hhmm(a.end) + '.', href: 'hom-nay.html' });
    });
    mine.forEach((a) => {
      if (live(a) && a.date >= today && !a.moved) items.push({ id: a.id + ':new', ts: stamp(a), icon: 'cal', title: 'Lịch hẹn mới ' + a.id, text: a.patient + ' đặt ' + a.svcName + ' lúc ' + hhmm(a.start) + ', ' + dateVN(a.date) + '.', href: 'lich-kham.html' });
      if (a.moved && live(a)) items.push({ id: a.id + ':mv' + a.movedCount, ts: a.moved.at, icon: 'clock', title: 'Lịch hẹn ' + a.id + ' đã đổi giờ', text: a.patient + ': từ ' + hhmm(a.moved.from.start) + ' ' + shortVN(a.moved.from.date) + ' sang ' + hhmm(a.start) + ' ' + dateVN(a.date) + (a.moved.by === 'admin' ? ' (do quản trị viên đổi).' : ' (bệnh nhân đổi).'), href: 'lich-kham.html' });
      if (a.status === STATUS.CANCEL_WAIT) items.push({ id: a.id + ':cw', ts: stamp(a), icon: 'clock', title: 'Bệnh nhân xin hủy lịch ' + a.id, text: a.patient + ' xin hủy lịch ' + hhmm(a.start) + ' ' + dateVN(a.date) + '. Lý do: ' + a.reason + '. Đang chờ quản trị viên duyệt.', href: 'lich-kham.html' });
      if (a.status === STATUS.CANCEL && a.date >= today) items.push({ id: a.id + ':c', ts: stamp(a), icon: 'x', title: 'Lịch ' + a.id + ' đã hủy', text: a.patient + ' - ' + hhmm(a.start) + ' ' + dateVN(a.date) + ' đã được hủy, khung giờ được giải phóng.', href: 'lich-kham.html' });
    });
    Leave.forDoctor(docName).forEach((x) => {
      const when = dateVN(x.date) + ' (' + SHIFT_LABEL[x.shift] + ')';
      if (x.status === LEAVE.WAIT) items.push({ id: x.id + ':w', ts: x.created, icon: 'clock', title: 'Đơn ' + x.type.toLowerCase() + ' đang chờ duyệt', text: when + '. Lý do: ' + x.reason + '.', href: 'lich-lam-viec.html' });
      if (x.status === LEAVE.OK) items.push({ id: x.id + ':ok', ts: x.decided || x.created, icon: 'check', title: 'Đơn ' + x.type.toLowerCase() + ' đã được duyệt', text: when + '. Phòng khám sẽ không xếp lịch hẹn cho bạn trong thời gian này.', href: 'lich-lam-viec.html' });
      if (x.status === LEAVE.NO) items.push({ id: x.id + ':no', ts: x.decided || x.created, icon: 'x', title: 'Đơn ' + x.type.toLowerCase() + ' bị từ chối', text: when + '. ' + (x.note ? 'Ghi chú: ' + x.note : 'Vui lòng liên hệ quản trị viên.'), href: 'lich-lam-viec.html' });
    });
    items.sort((x, y) => y.ts - x.ts);
    return items.map((i) => Object.assign(i, { read: !!read[i.id] }));
  },
  /* thông báo cho bệnh nhân: tạo từ trạng thái lịch hẹn, kết quả khám và tin nhắn của nhân viên */
  forPatient(name) {
    const read = DB.reads, items = [], today = dayAt(0);
    const ts = (a) => a.updated || Date.parse((a.created || a.date) + 'T08:00:00') || 0;
    Store.all().filter((a) => a.patient === name).forEach((a) => {
      const when = hhmm(a.start) + ', ' + dateVN(a.date), what = a.svcName + ' (' + a.id + ')';
      if (a.status === STATUS.PENDING) items.push({ id: a.id + ':pd', ts: ts(a), icon: 'clock', title: 'Lịch hẹn đang chờ xác nhận', text: what + ' lúc ' + when + ' đang chờ phòng khám xác nhận.', href: 'lich-hen.html' });
      if (a.status === STATUS.OK) {
        items.push({ id: a.id + ':ok', ts: ts(a), icon: 'check', title: 'Lịch hẹn đã được xác nhận', text: what + ' lúc ' + when + ' với ' + a.doctor + '.', href: 'lich-hen.html' });
        const h = Store.hoursUntil(a);
        if (h > 0 && !Store.fitsShift(a.doctor, a.date, a.start, a.end)) items.push({ id: a.id + ':lv', ts: Date.now(), icon: 'clock', title: 'Lịch hẹn cần đổi giờ', text: a.doctor + ' có lịch nghỉ vào ' + when + ' (' + what + '). Phòng khám sẽ liên hệ đổi giờ giúp bạn, hoặc bạn có thể tự đổi lịch.', href: 'lich-hen.html' });
        if (h > 0 && h <= 24) items.push({ id: a.id + ':rm', ts: Date.now(), icon: 'bell', title: 'Nhắc lịch khám sắp tới', text: 'Bạn có lịch ' + what + ' lúc ' + when + '. Vui lòng đến sớm 10 phút.', href: 'lich-hen.html' });
        if (a.cancelDenied) items.push({ id: a.id + ':cd', ts: ts(a) + 1, icon: 'x', title: 'Yêu cầu hủy lịch bị từ chối', text: 'Phòng khám chưa thể hủy ' + what + '. Lịch vẫn được giữ, vui lòng đến đúng giờ hoặc liên hệ hotline.', href: 'lich-hen.html' });
      }
      if (a.moved && a.moved.by === 'admin' && [STATUS.OK].includes(a.status)) items.push({ id: a.id + ':mv' + a.movedCount, ts: a.moved.at, icon: 'clock', title: 'Phòng khám đã đổi giờ lịch hẹn', text: what + ' chuyển sang ' + when + '.' + (a.moved.why ? ' Lý do: ' + a.moved.why + '.' : ''), href: 'lich-hen.html' });
      if (a.status === STATUS.CANCEL_WAIT) items.push({ id: a.id + ':cw', ts: ts(a), icon: 'clock', title: 'Yêu cầu hủy lịch đang chờ duyệt', text: 'Yêu cầu hủy ' + what + ' đã gửi tới phòng khám. Lịch vẫn được giữ cho đến khi được chấp nhận.', href: 'lich-hen.html' });
      if (a.status === STATUS.CANCEL && a.cancelBy === 'admin') items.push({ id: a.id + ':ab', ts: ts(a), icon: 'x', title: 'Phòng khám đã hủy lịch hẹn của bạn', text: what + ' lúc ' + when + ' đã bị hủy. Lý do: ' + a.reason + '. Bạn có thể đặt lại giờ khác.', href: 'lich-hen.html' });
      if (a.status === STATUS.CANCEL && a.cancelApproved) items.push({ id: a.id + ':ca', ts: ts(a), icon: 'x', title: 'Yêu cầu hủy lịch đã được chấp nhận', text: what + ' lúc ' + when + ' đã được hủy.', href: 'lich-hen.html' });
      if (a.status === STATUS.REJECT) items.push({ id: a.id + ':rj', ts: ts(a), icon: 'x', title: 'Lịch hẹn bị từ chối', text: what + ' lúc ' + when + ' không được phòng khám nhận. Vui lòng đặt giờ khác.', href: 'dat-lich.html' });
      if (a.status === STATUS.DONE && a.fee && !a.paid) items.push({ id: a.id + ':fee', ts: ts(a) + 2, icon: 'record', title: 'Phí khám cần thanh toán', text: what + ': ' + money(a.fee) + '. Vui lòng thanh toán tại quầy thu ngân.', href: 'ho-so-kham.html#' + a.id });
      if (a.status === STATUS.DONE && a.diagnosis) items.push({ id: a.id + ':dn', ts: ts(a), icon: 'record', title: 'Đã có kết quả khám', text: a.doctor + ' đã cập nhật chẩn đoán và dặn dò cho ' + what + '.', href: 'ho-so-kham.html#' + a.id });
    });
    const c = Chat.conv(name);
    c.msgs.filter((m) => m.from === 'staff').forEach((m) => items.push({ id: 'chat:' + m.t, ts: m.t, icon: 'chat', title: 'Nhân viên đã trả lời bạn', text: m.text.length > 110 ? m.text.slice(0, 110) + '...' : m.text, href: 'chat-box.html' }));
    items.sort((x, y) => y.ts - x.ts);
    return items.map((i) => Object.assign(i, { read: !!read[i.id] }));
  },
  unreadPatient(name) { return this.forPatient(name).filter((i) => !i.read).length; },
  markRead(ids) {     // ghi nhớ ở máy chủ (nền, không chặn giao diện); chỉ gửi những thông báo chưa đọc
    const fresh = ids.filter((i) => !DB.reads[i]); if (!fresh.length) return;
    fresh.forEach((i) => { DB.reads[i] = true; });
    API.call('POST', '/notif/read', { keys: fresh }).catch(() => {});
  },
  unread(docName) { return this.forDoctor(docName).filter((i) => !i.read).length; }
};

/* ---------- Hồ sơ bệnh nhân (người dùng tự nhập, lưu ở bảng users) ---------- */
const Patients = {
  raw(name) { return DB.profiles[name] || {}; },
  save(o) { const r = act('PUT', '/profile', o); return r; },
  /* Hồ sơ đúng như trong database; chưa có thông tin thì để trống (giao diện hiện "Chưa cập nhật"), không tự bịa */
  info(name) {
    const p = this.raw(name), o = { gender: '', dob: '', addr: '', blood: '', allergy: '' };
    Object.keys(p).forEach((k) => { if (p[k]) o[k] = p[k]; });
    const y = parseInt(String(o.dob).slice(0, 4), 10);
    return Object.assign(o, { age: y ? Math.max(1, new Date().getFullYear() - y) : null });
  }
};

Sync.load();   // nạp dữ liệu lần đầu ngay khi script được tải (các trang cũ đọc dữ liệu đồng bộ)
