/* Kho dữ liệu dùng chung cho các trang (lưu trong localStorage của trình duyệt).
   Khi làm backend thật: mỗi đối tượng bên dưới (Store, Accounts, Sched, Settings, Chat...) tương ứng một nhóm API
   (GET/POST/PATCH /api/...), riêng việc kiểm tra trùng giờ phải làm ở server trong một transaction. */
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

/* ---------- Danh mục: bác sĩ / dịch vụ có thể bị tạm ngưng hoặc sửa giá (admin) ---------- */
const Catalog = {
  KEY: 'sk_catalog_v1',
  get() { return LS.get(this.KEY, { doctors: {}, services: {} }); },
  apply() {
    const c = this.get();
    DOCTORS.forEach((d) => { d.active = true; Object.assign(d, c.doctors[d.id] || {}); });
    SERVICES.forEach((s) => { s.active = true; Object.assign(s, c.services[s.code] || {}); });
  },
  patch(kind, id, p) { const c = this.get(); c[kind][id] = Object.assign(c[kind][id] || {}, p); LS.set(this.KEY, c); this.apply(); }
};
Catalog.apply();
const activeDoctors = () => DOCTORS.filter((d) => d.active !== false);
const activeServices = () => SERVICES.filter((s) => s.active !== false);

/* ---------- Cài đặt hệ thống ---------- */
const Settings = {
  KEY: 'sk_settings_v1',
  defaults() { return { name: CLINIC.name, hotline: CLINIC.phone, address: CLINIC.address, email: CLINIC.email, open: '07:00', close: '17:30', cancelHours: 12, autoConfirm: true }; },
  get() { return Object.assign(this.defaults(), LS.get(this.KEY, {})); },
  save(o) { LS.set(this.KEY, o); this.apply(); },
  apply() { const s = this.get(); CLINIC.name = s.name; CLINIC.phone = s.hotline; CLINIC.address = s.address; CLINIC.email = s.email; }
};
Settings.apply();

/* ---------- Đơn nghỉ phép / nghỉ đột xuất của bác sĩ (admin duyệt) ---------- */
const LEAVE = { WAIT: 'Chờ duyệt', OK: 'Đã duyệt', NO: 'Từ chối' };
const Leave = {
  KEY: 'sk_leave_v1',
  all() {
    let l = LS.get(this.KEY, null);
    if (!l) { l = [{ id: 'NP-001', doctor: 'BS. Mai Thị Thùy Linh', date: addDays(9), shift: 'all', type: 'Nghỉ phép', reason: 'Việc gia đình', status: LEAVE.WAIT, created: Date.now() - 864e5, by: 'doctor' }]; LS.set(this.KEY, l); }
    return l;
  },
  forDoctor(name) { return this.all().filter((x) => x.doctor === name).sort((a, b) => b.date.localeCompare(a.date)); },
  nextId() { return 'NP-' + String(Math.max(0, ...this.all().map((x) => parseInt(x.id.split('-')[1], 10))) + 1).padStart(3, '0'); },
  add(o) { const l = this.all(); const x = Object.assign({ id: this.nextId(), status: LEAVE.WAIT, created: Date.now(), by: 'doctor', shift: 'all' }, o); l.push(x); LS.set(this.KEY, l); return x; },
  set(id, patch) { const l = this.all(); const x = l.find((y) => y.id === id); if (x) Object.assign(x, patch, { decided: Date.now() }); LS.set(this.KEY, l); return x; },
  remove(id) { LS.set(this.KEY, this.all().filter((x) => x.id !== id)); },
  /* ca (m: sáng, a: chiều) của bác sĩ ngày đó đã được duyệt nghỉ chưa */
  covers(docName, date, k) { return this.all().some((x) => x.doctor === docName && x.date === date && x.status === LEAVE.OK && (x.shift === 'all' || x.shift === k)); },
  /* lịch hẹn đang giữ chỗ nằm trong ca nghỉ */
  affected(docName, date, shift) {
    return Store.all().filter((a) => a.doctor === docName && a.date === date && HOLD.includes(a.status) && (shift === 'all' || (shift === 'm' ? a.start < 720 : a.start >= 720)));
  }
};
const SHIFT_LABEL = { all: 'Cả ngày', m: 'Ca sáng (07:00 - 11:30)', a: 'Ca chiều (13:00 - 17:30)' };

/* ---------- Lịch làm việc của bác sĩ: mẫu theo tuần (điều chỉnh được từng tuần; tuần đã qua bị khóa) ---------- */
const Sched = {
  KEY: 'sk_sched_v1',
  all() { return LS.get(this.KEY, {}); },
  template(doc) {        // ca mặc định lặp lại hằng tuần
    const o = this.all()[doc.id];
    if (o && o.week) return o.week;
    const w = {}; DAYS6.forEach((d) => { const x = doc.schedule.find((s) => s.day === d); w[d] = { m: !!x && x.shift.includes('Sáng'), a: !!x && x.shift.includes('Chiều') }; });
    return w;
  },
  week(doc, monday) {    // { 'Thứ 2': {m:true,a:false}, ... } của tuần bắt đầu từ `monday` (không truyền = mẫu mặc định)
    const o = this.all()[doc.id];
    if (monday && o && o.weeks && o.weeks[monday]) return o.weeks[monday];
    return this.template(doc);
  },
  isCustom(doc, monday) { const o = this.all()[doc.id]; return !!(o && o.weeks && o.weeks[monday]); },
  weekLocked(monday) { return shiftISO(monday, 6) < iso(new Date()); },      // tuần đã qua hoàn toàn
  dayLocked(date) { return date < iso(new Date()); },                       // ngày đã qua
  saveWeek(doc, monday, w) { const a = this.all(); const o = a[doc.id] = a[doc.id] || {}; o.weeks = o.weeks || {}; o.weeks[monday] = w; LS.set(this.KEY, a); },
  resetWeek(doc, monday) { const a = this.all(); const o = a[doc.id]; if (o && o.weeks) { delete o.weeks[monday]; LS.set(this.KEY, a); } },
  saveTemplate(doc, w) { const a = this.all(); a[doc.id] = Object.assign(a[doc.id] || {}, { week: w }); LS.set(this.KEY, a); },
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
const Store = {
  KEY: 'sk_appts_v4',
  all() { let list = LS.get(this.KEY, null); if (!list) { list = this.seed(); this.save(list); } return list; },
  save(list) { LS.set(this.KEY, list); },
  reset() { ['sk_appts_v4', 'sk_accounts_v1', 'sk_sched_v1', 'sk_chat_v1', 'sk_catalog_v1', 'sk_settings_v1', 'sk_notif_read_v1', 'sk_leave_v1'].forEach((k) => LS.del(k)); },
  /* đặt giờ gần giờ mong muốn nhất mà bác sĩ làm việc và không chồng lịch (dùng cho dữ liệu mẫu) */
  place(list, docName, offset, pref, min) {
    const doc = docByName(docName), dir = offset < 0 ? -1 : 1;
    for (let i = 0; i < 28; i++) {
      const date = dayAt(offset + dir * i), shifts = Sched.shiftsOn(doc, date); if (!shifts.length) continue;
      const busy = list.filter((a) => a.doctor === docName && a.date === date && HOLD.concat([STATUS.DONE]).includes(a.status)).map((a) => [a.start, a.end]);
      const cands = []; shifts.forEach(([s, e]) => { for (let t = s; t + min <= e; t += STEP) cands.push(t); });
      cands.sort((x, y) => Math.abs(x - pref) - Math.abs(y - pref));
      const t = cands.find((c) => !busy.some(([bs, be]) => overlaps(c, c + min, bs, be)));
      if (t !== undefined) return { date, start: t };
    }
    return { date: dayAt(offset), start: pref };
  },
  seed() {
    const list = [], A = 'BS. Nguyễn Hà An', LK = 'BS. Mai Thị Thùy Linh', KO = 'BS. Hoàng Thị Kim Oanh', VU = 'BS. Võ Nhã Uyên';
    let n = 1000;
    const mk = (pn, ph, docName, code, off, pref, status, extra) => {
      const sv = SERVICE_BY_CODE[code], p = this.place(list, docName, off, pref, sv.min); n++;
      list.push(Object.assign({ id: 'LH-' + n, patientId: pn === 'Nguyễn Minh Anh' ? 'BN001' : 'BN' + (100 + n % 97), patient: pn, phone: ph, doctor: docName, svc: code, svcName: sv.name,
        date: p.date, start: p.start, end: p.start + sv.min, status, reason: '', note: '', source: 'online', created: dayAt(Math.min(-1, off - 5)) }, extra || {}));
    };
    /* hôm nay của BS. Nguyễn Hà An (giống thiết kế gốc: 5 bệnh nhân, 1 người đã khám xong) */
    mk('Lê Quang Huy', '0903 128 457', A, 'DV02', 0, 510, STATUS.DONE, { fee: 250000, paid: true, payMethod: 'Tiền mặt', paidAt: Date.now() - 2e6, diagnosis: 'Viêm lợi nhẹ do cao răng', treatment: 'Cạo vôi răng và đánh bóng', advice: 'Súc miệng nước muối, dùng chỉ nha khoa. Tái khám sau 6 tháng.', note: 'Khám lần đầu' });
    mk('Nguyễn Minh Anh', '0905 123 456', A, 'DV01', 0, 540, STATUS.OK, { note: 'Tái khám' });
    mk('Phan Thị Lan', '0935 702 118', A, 'DV01', 0, 600, STATUS.OK, { note: 'Đau răng số 46' });
    mk('Đỗ Văn Bình', '0977 314 905', A, 'DV01', 0, 645, STATUS.OK, { note: 'Răng khôn' });
    mk('Hoàng Gia Hân', '0866 905 214', A, 'DV01', 0, 690, STATUS.OK, { note: 'Khám định kỳ' });
    mk('Trần Văn Bình', '0912 345 678', A, 'DV01', 1, 510, STATUS.OK);
    mk('Nguyễn Minh Anh', '0905 123 456', LK, 'DV03', 3, 840, STATUS.OK);
    mk('Lê Thị Cẩm', '0938 222 111', A, 'DV02', 1, 660, STATUS.OK, { source: 'phone' });
    mk('Phạm Quốc Đạt', '0977 888 999', LK, 'DV04', 2, 480, STATUS.OK);
    mk('Võ Thị Em', '0903 456 789', KO, 'DV01', 2, 600, STATUS.CANCEL_WAIT, { reason: 'Con bị ốm, không đưa đi được' });
    mk('Đỗ Gia Huy', '0966 111 222', VU, 'DV08', 3, 780, STATUS.OK);
    mk('Nguyễn Minh Anh', '0905 123 456', KO, 'DV02', -14, 510, STATUS.DONE, { fee: 300000, paid: true, payMethod: 'Chuyển khoản', paidAt: Date.now() - 12e8, diagnosis: 'Vôi răng độ 2, viêm nướu nhẹ', treatment: 'Cạo vôi siêu âm, đánh bóng', advice: 'Dùng chỉ nha khoa hằng ngày. Tái khám sau 6 tháng.', note: 'Cạo vôi, đánh bóng. Dặn tái khám sau 6 tháng.' });
    mk('Nguyễn Minh Anh', '0905 123 456', VU, 'DV08', -40, 600, STATUS.CANCEL, { reason: 'Lịch họp đột xuất', cancelApproved: true });
    mk('Ngô Mỹ Linh', '0944 555 666', A, 'DV01', -3, 450, STATUS.DONE, { fee: 150000, paid: false, diagnosis: 'Sâu răng số 36 mức độ 1', treatment: 'Hẹn trám răng', advice: 'Hạn chế đồ ngọt', note: 'Khám tổng quát' });
    mk('Hoàng Minh Khôi', '0922 333 444', LK, 'DV03', -5, 900, STATUS.DONE, { fee: 450000, paid: false, diagnosis: 'Sâu răng số 46', treatment: 'Trám composite', advice: 'Tránh nhai đồ cứng 24 giờ', note: 'Trám răng' });
    mk('Bùi Thanh Tâm', '0911 000 123', KO, 'DV02', -9, 480, STATUS.CANCEL, { reason: 'Bận công tác' });
    return list;
  },
  nextId() { const n = this.all().map((a) => parseInt(a.id.split('-')[1], 10)); return 'LH-' + (Math.max(1000, ...n) + 1); },
  busy(docName, date, ignoreId) { return this.all().filter((a) => a.doctor === docName && a.date === date && HOLD.includes(a.status) && a.id !== ignoreId).map((a) => [a.start, a.end]); },
  /* giờ hẹn: nằm trong ca làm việc của bác sĩ ngày đó, đủ thời lượng dịch vụ và không chồng lịch nào */
  slots(docName, date, minutes, ignoreId) {
    /* các khung giờ xếp liền nhau theo thời lượng dịch vụ (vd 40 phút: 07:00-07:40, 07:40-08:20...);
       đoạn đã có lịch được hiển thị là "đã kín", khung kế tiếp bắt đầu ngay sau khi lịch đó kết thúc */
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
  book(a) {   // kiểm tra lần cuối rồi mới ghi (ở server là transaction)
    const list = this.all();
    if (!this.fitsShift(a.doctor, a.date, a.start, a.end)) return { ok: false, error: 'Bác sĩ không làm việc trong khung giờ này.' };
    if (list.some((x) => x.doctor === a.doctor && x.date === a.date && HOLD.includes(x.status) && overlaps(a.start, a.end, x.start, x.end)))
      return { ok: false, error: 'Khung giờ này vừa có người đặt trước. Vui lòng chọn giờ khác.' };
    a.status = STATUS.OK; a.id = this.nextId(); list.push(a); this.save(list);
    Chat.system(a.patient, 'Bạn đã đặt lịch ' + a.id + ' lúc ' + hhmm(a.start) + ' ' + dateVN(a.date) + '.', true);
    return { ok: true, appt: a };
  },
  update(id, patch) { const list = this.all(); const a = list.find((x) => x.id === id); if (a) Object.assign(a, patch, { updated: Date.now() }); this.save(list); return a; },
  requestCancel(id, reason) { return this.update(id, { status: STATUS.CANCEL_WAIT, reason, cancelDenied: false }); },
  approveCancel(id) { return this.update(id, { status: STATUS.CANCEL, cancelApproved: true }); },   // admin chấp nhận hủy
  denyCancel(id) { return this.update(id, { status: STATUS.OK, cancelDenied: true }); },             // admin từ chối hủy
  /* đổi lịch: giữ dịch vụ + bác sĩ, chọn lại ngày giờ; by = 'patient' | 'admin' */
  reschedule(id, date, start, by, why) {
    const list = this.all(), a = list.find((x) => x.id === id); if (!a) return { ok: false, error: 'Không tìm thấy lịch hẹn.' };
    const end = start + (a.end - a.start);
    if (date < iso(new Date())) return { ok: false, error: 'Không thể đổi sang ngày đã qua.' };
    if (!this.fitsShift(a.doctor, date, start, end)) return { ok: false, error: 'Bác sĩ không làm việc trong khung giờ này.' };
    if (list.some((x) => x.id !== id && x.doctor === a.doctor && x.date === date && HOLD.includes(x.status) && overlaps(start, end, x.start, x.end))) return { ok: false, error: 'Khung giờ này đã có lịch. Vui lòng chọn giờ khác.' };
    const moved = { from: { date: a.date, start: a.start }, by, why: why || '', at: Date.now() };
    this.update(id, { date, start, end, moved, movedCount: (a.movedCount || 0) + 1, status: a.status === STATUS.CANCEL_WAIT ? a.status : STATUS.OK });
    return { ok: true };
  },
  /* thanh toán: bác sĩ nhập chi phí khi hoàn thành khám, admin thu tiền */
  feeOf(code) { const m = (SERVICE_BY_CODE[code] || { price: '0' }).price.match(/[\d.]+/); return m ? parseInt(m[0].replace(/\./g, ''), 10) : 0; },
  pay(id, method) { return this.update(id, { paid: true, payMethod: method, paidAt: Date.now() }); },
  me() { try { return JSON.parse(sessionStorage.getItem('user')); } catch (e) { return null; } },
  hoursUntil(a) { const d = parseISO(a.date); d.setMinutes(a.start); return (d - new Date()) / 36e5; }
};
const money = (n) => (Number(n) || 0).toLocaleString('vi-VN') + 'đ';
const timeRange = (a) => hhmm(a.start) + ' - ' + hhmm(a.end);
const badgeOf = (st) => ({ [STATUS.OK]: 'badge-ok', [STATUS.DONE]: 'badge-blue', [STATUS.PENDING]: 'badge-warn', [STATUS.CANCEL_WAIT]: 'badge-warn', [STATUS.CANCEL]: 'badge-bad', [STATUS.REJECT]: 'badge-bad' }[st] || 'badge-blue');

/* ---------- Tài khoản ---------- */
const Accounts = {
  KEY: 'sk_accounts_v1',
  seed() {
    const list = [{ email: 'minhanh@gmail.com', password: '123456', role: 'patient', name: 'Nguyễn Minh Anh', locked: false },
      { email: 'admin@gmail.com', password: '123456', role: 'admin', name: 'Quản trị viên', locked: false }];
    const taken = new Set();
    const noTone = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
    DOCTORS.forEach((d) => {
      const w = noTone(d.fullName).split(' '); let e = 'bs.' + w[w.length - 1];
      if (taken.has(e)) e += '.' + w[0][0]; taken.add(e);
      list.push({ email: e + '@gmail.com', password: '123456', role: 'doctor', name: d.name, locked: false });
    });
    return list;
  },
  all() { let l = LS.get(this.KEY, null); if (!l) { l = this.seed(); LS.set(this.KEY, l); } return l; },
  save(l) { LS.set(this.KEY, l); },
  find(email) { const e = String(email || '').trim().toLowerCase(); return this.all().find((a) => a.email.toLowerCase() === e); },
  add(acc) { const l = this.all(); l.push(Object.assign({ locked: false }, acc)); this.save(l); },
  patch(email, p) { const l = this.all(); const a = l.find((x) => x.email === email); if (a) Object.assign(a, p); this.save(l); }
};

/* ---------- Chat box ---------- */
const Chat = {
  KEY: 'sk_chat_v1',
  all() {
    let c = LS.get(this.KEY, null);
    if (!c) {
      const t = Date.now();
      c = { 'Trần Văn Bình': { handoff: true, unread: true, msgs: [{ from: 'patient', text: 'Mình muốn hỏi nhổ răng khôn có đau không?', t: t - 36e5 }, { from: 'bot', text: 'Tiểu phẫu nhổ răng khôn được gây tê tại chỗ nên không đau khi làm. Bạn có muốn gặp nhân viên tư vấn không?', t: t - 36e5 + 1000 }, { from: 'patient', text: 'Có, nhờ nhân viên tư vấn giúp mình', t: t - 3e6 }] },
        'Lê Thị Cẩm': { handoff: false, unread: false, msgs: [{ from: 'patient', text: 'Phòng khám làm việc mấy giờ?', t: t - 864e5 }, { from: 'bot', text: 'Phòng khám làm việc Thứ 2 - Thứ 7, sáng 07:00 - 11:30, chiều 13:00 - 17:30.', t: t - 864e5 + 1000 }] } };
      LS.set(this.KEY, c);
    }
    return c;
  },
  conv(name) { return this.all()[name] || { handoff: false, unread: false, msgs: [] }; },
  add(name, from, text, extra) {
    const c = this.all(); const v = c[name] || (c[name] = { handoff: false, unread: false, msgs: [] });
    v.msgs.push({ from, text, t: Date.now() }); Object.assign(v, extra || {});
    if (from === 'patient' && v.handoff) v.unread = true; if (from === 'staff') v.unread = false;
    LS.set(this.KEY, c);
  },
  system(name, text) { this.add(name, 'bot', text); },
  markRead(name) { const c = this.all(); if (c[name]) { c[name].unread = false; LS.set(this.KEY, c); } }
};

/* ---------- Thông báo cho bác sĩ (tạo từ lịch hẹn) ---------- */
const Notif = {
  KEY: 'sk_notif_read_v1',
  forDoctor(docName) {
    const read = LS.get(this.KEY, {}), items = [], doc = docByName(docName), today = dayAt(0), tmr = shiftISO(today, 1);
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
    const read = LS.get(this.KEY, {}), items = [], today = dayAt(0);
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
  markRead(ids) { const r = LS.get(this.KEY, {}); ids.forEach((i) => { r[i] = true; }); LS.set(this.KEY, r); },
  unread(docName) { return this.forDoctor(docName).filter((i) => !i.read).length; }
};


/* ---------- Thông tin bệnh nhân (hồ sơ người dùng tự nhập; chưa nhập thì lấy dữ liệu mẫu) ---------- */
const Patients = {
  info(name) {
    const p = LS.get('sk_profile_' + name, null) || {};
    let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 100003;
    const female = /Thị|Mỹ|Thanh Tâm|Gia Hân|Minh Anh|Thu|Lan|Linh|Em|Cẩm/.test(name);
    const def = { gender: female ? 'Nữ' : 'Nam', dob: (1965 + h % 45) + '-' + String(1 + h % 12).padStart(2, '0') + '-' + String(1 + h % 27).padStart(2, '0'),
      addr: ['Hòa Khánh, Đà Nẵng', 'Thanh Khê, Đà Nẵng', 'Liên Chiểu, Đà Nẵng', 'Hải Châu, Đà Nẵng'][h % 4], blood: ['A', 'B', 'O', 'AB'][h % 4],
      allergy: ['Không có', 'Dị ứng thuốc tê (lidocain)', 'Cao huyết áp', 'Tiểu đường type 2', 'Không có'][h % 5] };
    if (name === 'Nguyễn Minh Anh') Object.assign(def, { dob: '1998-05-12', gender: 'Nữ', allergy: 'Không có', blood: 'O' });
    const o = Object.assign({}, def); Object.keys(p).forEach((k) => { if (p[k]) o[k] = p[k]; });
    const age = Math.max(1, new Date().getFullYear() - parseInt(String(o.dob).slice(0, 4), 10));
    return Object.assign(o, { age });
  }
};
