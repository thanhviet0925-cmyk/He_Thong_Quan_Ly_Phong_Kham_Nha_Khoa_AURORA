/* Kiểm thử API đầu-cuối (gọi máy chủ thật + PostgreSQL thật). Chạy: node server.js (cửa sổ khác) rồi node test/api.test.js */
const B = process.env.BASE || 'http://localhost:3055/api'; let fails = 0, n = 0;
const T = (name, ok, extra) => { n++; if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + JSON.stringify(extra))); };
const api = async (m, p, tok, body) => { const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; };
const login = async (e, p = '123456') => (await api('POST', '/auth/login', null, { email: e, password: p })).j;
const nextDay = (k) => { const d = new Date(); d.setDate(d.getDate() + k); while (d.getDay() === 0) d.setDate(d.getDate() + 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
(async () => {
  let r = await api('POST', '/auth/login', null, { email: 'minhanh@gmail.com', password: 'sai' }); T('đăng nhập sai bị 401', r.s === 401, r);
  const P = (await login('minhanh@gmail.com')).token, A = (await login('admin@gmail.com')).token, D = (await login('bs.an@gmail.com')).token;
  T('3 tài khoản đăng nhập được', P && A && D);
  // admin phụ (tạo bằng giao diện admin): chỉ có quyền lịch hẹn, bệnh nhân, chat
  const lem = 'phu' + Date.now() + '@gmail.com';
  await api('POST', '/admin/accounts', A, { email: lem, password: 'abcdef', role: 'admin', name: 'Admin phụ' });
  await api('PUT', '/admin/permissions/' + lem, A, { perms: ['appointments', 'patients', 'chat'] });
  const L = (await login(lem, 'abcdef')).token;
  r = await api('POST', '/auth/register', null, { fullName: 'Trần Thử', phone: '0912345678', email: 'thu' + Date.now() + '@gmail.com', password: 'abcdef' }); T('đăng ký (kèm mã bệnh nhân BN....)', r.j && r.j.ok && /^BN\d{4}$/.test(r.j.code), r);
  r = await api('GET', '/snapshot'); const c = r.j.catalog;
  T('snapshot khách: phòng khám + 12 dịch vụ + 16 bác sĩ từ DB', c.clinic.name === 'Nha Khoa AURORA' && c.services.length === 12 && c.doctors.length === 16 && c.highlights.length === 4 && c.doctors.find((d) => d.id === 'BS05').shifts.length === 12, c.clinic);
  T('dịch vụ có đủ trường mô tả', c.services[0].desc && c.services[0].steps && c.services[0].price && c.services[0].min > 0, c.services[0]);
  const day = nextDay(3);
  r = await api('GET', '/appointments/slots?doctor=BS05&date=' + day + '&service=DV01', P); const free = ((r.j && r.j.slots) || []).filter((s) => s.free); T('giờ trống ' + free.length, free.length > 3, r.j);
  const start = free[1].start;
  r = await api('POST', '/appointments', P, { doctorId: 'BS05', serviceCode: 'DV01', date: day, start, note: 'thử' }); const code = r.j && r.j.id; T('đặt lịch ' + code, !!code, r);
  r = await api('POST', '/appointments', P, { doctorId: 'BS05', serviceCode: 'DV01', date: day, start }); T('đặt trùng giờ bị 409', r.s === 409, r);
  r = await api('POST', '/appointments', P, { doctorId: 'BS05', serviceCode: 'DV01', date: day, start: start + 10 }); T('đặt chồng một phần bị 409', r.s === 409, r);
  r = await api('POST', '/appointments', P, { doctorId: 'BS01', serviceCode: 'DV08', date: day, start }); T('bác sĩ không làm dịch vụ đó bị 400', r.s === 400, r);
  r = await api('GET', '/appointments/slots?doctor=BS05&date=' + day + '&service=DV01', P); T('giờ vừa đặt hết trống', !(r.j.slots.find((s) => s.start === start) || {}).free, r.j);
  r = await api('GET', '/snapshot', P); const mine = r.j.appts.find((a) => a.id === code); T('snapshot bệnh nhân có lịch mới (đủ trường)', mine && mine.status === 'Đã xác nhận' && mine.doctor === 'BS. Nguyễn Hà An' && mine.svcName && mine.date === day && mine.start === start && mine.note === 'thử', mine);
  T('bệnh nhân có profile từ DB', r.j.profiles['Nguyễn Minh Anh'] && r.j.profiles['Nguyễn Minh Anh'].blood === 'O' && r.j.profiles['Nguyễn Minh Anh'].addr, r.j.profiles);
  r = await api('POST', '/appointments/' + code + '/cancel-request', P, {}); T('hủy không lý do bị chặn', r.s === 400, r);
  r = await api('POST', '/appointments/' + code + '/cancel-request', P, { reason: 'Bận việc' }); T('xin hủy', r.s === 200, r);
  r = await api('GET', '/snapshot', A); T('admin thấy "Chờ duyệt hủy" + lý do', (r.j.appts.find((a) => a.id === code) || {}).status === 'Chờ duyệt hủy' && r.j.appts.find((a) => a.id === code).reason === 'Bận việc', 0);
  r = await api('POST', '/appointments/' + code + '/cancel-approve', A, {}); T('admin duyệt hủy', r.s === 200, r);
  r = await api('GET', '/snapshot', A); T('lịch đã hủy', (r.j.appts.find((a) => a.id === code) || {}).status === 'Đã hủy', 0);
  // đổi lịch + khám + thanh toán trên lịch mẫu sắp tới
  r = await api('GET', '/snapshot', P); const up = r.j.appts.find((a) => a.status === 'Đã xác nhận' && a.note === 'Dữ liệu mẫu');
  r = await api('POST', '/appointments/' + up.id + '/reschedule', P, { date: nextDay(5), start: 600 }); T('đổi lịch bệnh nhân', r.s === 200, r);
  r = await api('POST', '/appointments/' + up.id + '/reschedule', A, { date: nextDay(6), start: 600 }); T('admin đổi lịch thiếu lý do bị 400', r.s === 400, r);
  r = await api('POST', '/appointments/' + up.id + '/reschedule', A, { date: nextDay(6), start: 600, why: 'Bác sĩ bận' }); T('admin đổi lịch có lý do', r.s === 200, r);
  // lịch hôm nay để bác sĩ khám: admin đặt qua điện thoại
  const today = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  if (new Date().getDay() !== 0) {
    const sl = (await api('GET', '/appointments/slots?doctor=BS05&date=' + today + '&service=DV01', A)).j.slots.filter((s) => s.free);
    if (sl.length) {
      r = await api('POST', '/appointments', A, { doctorId: 'BS05', serviceCode: 'DV01', date: today, start: sl[sl.length - 1].start, patientName: 'Khách Gọi Điện', phone: '0987654321' }); const c2 = r.j && r.j.id; T('admin đặt lịch cho khách gọi điện', !!c2, r);
      r = await api('POST', '/appointments/' + c2 + '/start', D, {}); T('bác sĩ bấm Lượt khám', r.s === 200, r);
      r = await api('POST', '/appointments/' + c2 + '/complete', D, { diagnosis: 'Sâu răng', treatment: 'Trám', advice: 'Đánh răng', fee: 250000 }); T('hoàn thành khám', r.s === 200, r);
      r = await api('GET', '/appointments/payments', A); T('xuất hiện ở danh sách thu tiền', Array.isArray(r.j) && r.j.some((a) => a.id === c2), r.s);
      r = await api('POST', '/appointments/' + c2 + '/pay', A, { method: 'Tiền mặt', amount: 260000 }); T('thu tiền', r.s === 200, r);
      r = await api('POST', '/appointments/' + c2 + '/pay', A, { method: 'Tiền mặt', amount: 260000 }); T('thu lần hai bị chặn', r.s >= 400, r);
      r = await api('GET', '/snapshot', A); const a2 = r.j.appts.find((a) => a.id === c2); T('snapshot admin: đã khám + thu tiền + chẩn đoán', a2 && a2.status === 'Hoàn thành' && a2.paid && a2.fee === 260000 && a2.diagnosis === 'Sâu răng' && a2.payMethod === 'Tiền mặt', a2);
    }
  }
  // nghỉ phép
  r = await api('POST', '/leaves', D, { type: 'Nghỉ phép', date: nextDay(1), shift: 'all', reason: 'Việc nhà' }); T('nghỉ phép dưới 3 ngày bị chặn', r.s === 400, r);
  const d9 = (() => { const d = new Date(); d.setDate(d.getDate() + 12); while (d.getDay() === 0) d.setDate(d.getDate() + 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  r = await api('POST', '/leaves', D, { type: 'Nghỉ phép', date: d9, shift: 'all', reason: 'Việc nhà' }); T('gửi đơn nghỉ phép', r.s === 200, r);
  r = await api('GET', '/snapshot', A); const lv = r.j.leaves.find((l) => l.date === d9 && l.status === 'Chờ duyệt'); T('admin thấy đơn nghỉ', !!lv && /^NP-/.test(lv.id), r.j.leaves);
  r = await api('POST', '/leaves/' + lv.id + '/decide', A, { status: 'Đã duyệt' }); T('duyệt đơn', r.s === 200, r);
  r = await api('GET', '/appointments/slots?doctor=BS05&date=' + d9 + '&service=DV01', P); T('ngày nghỉ không còn giờ trống', r.j.slots.filter((s) => s.free).length === 0, r.j);
  // lịch tuần
  const wk = (() => { const d = new Date(); d.setDate(d.getDate() + 14); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  r = await api('GET', '/schedule/BS05?week=' + wk, A); T('đọc lịch tuần', r.s === 200, r);
  // chat
  r = await api('POST', '/chat/send', P, { text: 'Phòng khám mở cửa mấy giờ?' }); r = await api('GET', '/snapshot', P); let ms = r.j.chat['Nguyễn Minh Anh']; T('bot trả lời giờ làm việc từ DB', !ms.handoff && /07:00 - 11:30/.test(ms.msgs[ms.msgs.length - 1].text) && /AURORA/.test(ms.msgs[ms.msgs.length - 1].text), ms.msgs.slice(-1));
  r = await api('POST', '/chat/send', P, { text: 'Bác sĩ Khánh làm việc thứ mấy?' }); r = await api('GET', '/snapshot', P); ms = r.j.chat['Nguyễn Minh Anh']; T('bot trả lời lịch bác sĩ từ DB', /Khánh/.test(ms.msgs[ms.msgs.length - 1].text) && /Thứ/.test(ms.msgs[ms.msgs.length - 1].text), ms.msgs.slice(-1));
  r = await api('POST', '/chat/send', P, { text: 'Tẩy trắng răng giá bao nhiêu?' }); r = await api('GET', '/snapshot', P); ms = r.j.chat['Nguyễn Minh Anh']; T('bot báo giá + bác sĩ phụ trách từ DB', /đ/.test(ms.msgs[ms.msgs.length - 1].text) && /Bác sĩ phụ trách/.test(ms.msgs[ms.msgs.length - 1].text), ms.msgs.slice(-1));
  r = await api('POST', '/chat/send', P, { text: 'Răng mình đang đau nhiều' }); r = await api('GET', '/snapshot', P); ms = r.j.chat['Nguyễn Minh Anh']; T('câu đau răng -> chuyển nhân viên', ms.handoff === true, ms);
  r = await api('GET', '/snapshot', A); T('admin thấy cuộc chat chờ trả lời', r.j.chat['Nguyễn Minh Anh'] && r.j.chat['Nguyễn Minh Anh'].unread === true, 0);
  r = await api('POST', '/admin/chat/1', A, { text: 'Chào bạn, mời bạn đến sớm nhé' }); r = await api('GET', '/snapshot', P); ms = r.j.chat['Nguyễn Minh Anh']; T('bệnh nhân nhận trả lời của nhân viên', ms.msgs.some((m) => m.from === 'staff'), ms.msgs.slice(-2));
  // sau khi nhân viên trả lời, câu hỏi bot trả lời được thì bot vẫn tự trả lời (không đứng im)
  r = await api('POST', '/chat/send', P, { text: 'Phòng khám mở cửa mấy giờ?' }); r = await api('GET', '/snapshot', P); ms = r.j.chat['Nguyễn Minh Anh']; const last = ms.msgs[ms.msgs.length - 1];
  T('sau khi nhân viên trả lời, bot vẫn tự trả lời câu mới', last.from === 'bot' && /07:00 - 11:30/.test(last.text) && ms.handoff === false, ms.msgs.slice(-2));
  const before = ms.msgs.length;
  r = await api('POST', '/chat/send', P, { text: 'Răng mình vẫn đau nhiều lắm' }); r = await api('POST', '/chat/send', P, { text: 'Cho mình hỏi thêm về răng đau' }); r = await api('GET', '/snapshot', P); ms = r.j.chat['Nguyễn Minh Anh'];
  T('câu khó -> chuyển nhân viên lại, không gửi trùng thông báo chờ', ms.handoff === true && ms.msgs.slice(before).filter((m) => m.from === 'bot').length <= 1, ms.msgs.slice(before));
  r = await api('POST', '/chat/send', P, { text: 'Địa chỉ phòng khám ở đâu?' }); r = await api('GET', '/snapshot', P); ms = r.j.chat['Nguyễn Minh Anh'];
  T('đang chờ nhân viên vẫn hỏi được câu tự động', ms.msgs[ms.msgs.length - 1].from === 'bot' && ms.unread === true, ms.msgs.slice(-1));
  r = await api('GET', '/snapshot', A); T('admin vẫn thấy cuộc chat chờ', r.j.chat['Nguyễn Minh Anh'].unread === true, 0);
  // hồ sơ, thông báo, tài khoản
  r = await api('PUT', '/profile', P, { name: 'Nguyễn Minh Anh', phone: '0905123456', gender: 'Nữ', dob: '1998-05-12', addr: 'Liên Chiểu, Đà Nẵng', blood: 'O', allergy: 'Không' }); T('lưu hồ sơ', r.s === 200, r);
  r = await api('GET', '/snapshot', P); T('hồ sơ đã lưu', r.j.profiles['Nguyễn Minh Anh'].addr === 'Liên Chiểu, Đà Nẵng', 0);
  // BẢNG BỆNH NHÂN (hồ sơ tách khỏi tài khoản)
  r = await api('GET', '/snapshot', P); const mp = r.j.profiles['Nguyễn Minh Anh'];
  T('bệnh nhân có mã BN và chỉ thấy hồ sơ của chính mình', /^BN\d{4}$/.test(mp.code) && mp.email === 'minhanh@gmail.com' && Object.keys(r.j.profiles).length === 1, r.j.profiles);
  const gslots = (await api('GET', '/appointments/slots?doctor=BS05&date=' + nextDay(9) + '&service=DV01', A)).j.slots.filter((s) => s.free);
  r = await api('POST', '/appointments', A, { doctorId: 'BS05', serviceCode: 'DV01', date: nextDay(9), start: gslots[0].start, patientName: 'Khách Mới Gọi', phone: '0911222333' }); const g1 = r.j && r.j.id;
  const gs2 = (await api('GET', '/appointments/slots?doctor=BS05&date=' + nextDay(10) + '&service=DV01', A)).j.slots.filter((s) => s.free);
  r = await api('POST', '/appointments', A, { doctorId: 'BS05', serviceCode: 'DV01', date: nextDay(10), start: gs2[0].start, patientName: 'khách mới gọi', phone: '0911222333' }); const g2 = r.j && r.j.id;
  r = await api('GET', '/snapshot', A); const gp = Object.values(r.j.profiles).filter((x) => /^khách mới gọi$/i.test(x.name)), ga = r.j.appts.filter((a) => a.id === g1 || a.id === g2);
  T('khách gọi điện có hồ sơ riêng (chưa có tài khoản), đặt lần 2 dùng lại hồ sơ cũ', gp.length === 1 && !gp[0].email && /^BN\d{4}$/.test(gp[0].code) && ga.length === 2 && ga[0].patientId === ga[1].patientId && ga[0].patientId === gp[0].id, { gp, ga });
  if (process.env.JWT_SECRET) { const old = require('jsonwebtoken').sign({ id: 1, role: 'patient', name: 'x', email: 'x' }, process.env.JWT_SECRET); r = await api('GET', '/appointments/mine', old); T('token cũ thiếu patientId bị yêu cầu đăng nhập lại', r.s === 401, r); }
  r = await api('POST', '/notif/read', P, { keys: ['a:1', 'b:2'] }); r = await api('GET', '/snapshot', P); T('thông báo đã đọc được nhớ', r.j.reads['a:1'] && r.j.reads['b:2'], r.j.reads);
  r = await api('PUT', '/doctor/profile', D, { phone: '0987654321', intro: 'Xin chào' }); r = await api('GET', '/snapshot', D); T('bác sĩ lưu giới thiệu ngắn', r.j.catalog.doctors.find((d) => d.id === 'BS05').introShort === 'Xin chào', 0);
  const em = 'moi' + Date.now() + '@gmail.com';
  r = await api('POST', '/admin/accounts', A, { email: em, password: 'abcdef', role: 'patient', name: 'Khách Mới' }); T('admin tạo tài khoản', r.s === 200, r);
  r = await api('PATCH', '/admin/accounts/' + em, A, { locked: true }); const lg = await api('POST', '/auth/login', null, { email: em, password: 'abcdef' }); T('khóa tài khoản -> không đăng nhập được', r.s === 200 && lg.s === 403, lg);
  r = await api('POST', '/admin/accounts/' + em + '/reset-password', A, { password: 'abc123' }); T('đặt lại mật khẩu', r.s === 200, r);
  r = await api('GET', '/snapshot', A); T('admin có danh sách tài khoản + perms', r.j.accounts.length > 10 && r.j.perms.length === 10, r.j.perms);
  r = await api('PATCH', '/admin/doctors/BS16', A, { active: false }); r = await api('GET', '/snapshot'); T('tạm ngưng bác sĩ', r.j.catalog.doctors.find((d) => d.id === 'BS16').active === false, 0); await api('PATCH', '/admin/doctors/BS16', A, { active: true });
  r = await api('PATCH', '/admin/services/DV01', A, { priceText: '200.000 - 300.000đ', priceFrom: '200000' }); r = await api('GET', '/snapshot'); T('sửa giá dịch vụ', r.j.catalog.services[0].price === '200.000 - 300.000đ', 0);
  // phân quyền
  r = await api('GET', '/admin/permissions', L); T('admin phụ xem phân quyền -> 403', r.s === 403, r);
  r = await api('GET', '/appointments/payments', L); T('admin phụ thanh toán -> 403', r.s === 403, r);
  r = await api('GET', '/appointments', L); T('admin phụ lịch hẹn -> 200', r.s === 200, r);
  r = await api('PUT', '/admin/permissions/' + lem, A, { perms: ['appointments', 'payments'] }); r = await api('GET', '/appointments/payments', L); T('cấp quyền có hiệu lực ngay', r.s === 200, r);
  r = await api('GET', '/admin/chat', L); T('thu hồi quyền chat có hiệu lực ngay', r.s === 403, r);
  // phân quyền theo vai trò: bệnh nhân + bác sĩ
  r = await api('GET', '/admin/permissions', A); T('admin thấy quyền nhóm bệnh nhân (4) + bác sĩ (3)', r.j.roles.patient.perms.length === 4 && r.j.roles.doctor.perms.length === 3, r.j.roles);
  r = await api('PUT', '/admin/role-permissions/patient', P, { perms: [] }); T('bệnh nhân không đổi được phân quyền -> 403', r.s === 403, r);
  r = await api('PUT', '/admin/role-permissions/patient', L, { perms: [] }); T('admin phụ không có quyền roles -> 403', r.s === 403, r);
  r = await api('PUT', '/admin/role-permissions/patient', A, { perms: ['xem_ho_so', 'doi_huy_lich'] }); T('tắt Đặt lịch + Chat cho nhóm bệnh nhân', r.s === 200, r);
  r = await api('POST', '/appointments', P, { doctorId: 'BS05', serviceCode: 'DV01', date: day, start: start + 300 }); T('bệnh nhân bị tắt Đặt lịch -> 403', r.s === 403 && /Đặt lịch khám/.test(r.j.error), r);
  r = await api('POST', '/chat/send', P, { text: 'xin chào' }); T('bệnh nhân bị tắt Chat -> 403', r.s === 403, r);
  r = await api('GET', '/snapshot', P); T('snapshot bệnh nhân báo đúng quyền, không gửi chat', r.j.perms.length === 2 && !r.j.perms.includes('chat') && Object.keys(r.j.chat).length === 0, r.j.perms);
  r = await api('PUT', '/admin/role-permissions/patient', A, { perms: ['dat_lich', 'doi_huy_lich', 'chat'] }); r = await api('GET', '/snapshot', P);
  T('tắt Xem hồ sơ: máy chủ cắt chẩn đoán + chi phí', !r.j.perms.includes('xem_ho_so') && r.j.appts.length > 0 && r.j.appts.every((a) => a.diagnosis === undefined && a.fee === undefined && a.paid === undefined), r.j.perms);
  r = await api('PUT', '/admin/role-permissions/patient', A, { perms: ['dat_lich', 'doi_huy_lich', 'xem_ho_so', 'chat'] }); r = await api('POST', '/chat/send', P, { text: 'Phòng khám ở đâu?' }); T('bật lại quyền -> bệnh nhân dùng được ngay', r.s === 200, r);
  r = await api('PUT', '/admin/role-permissions/doctor', A, { perms: [] });
  r = await api('POST', '/leaves', D, { type: 'Nghỉ phép', date: nextDay(20), shift: 'all', reason: 'Việc nhà' }); T('bác sĩ bị tắt Lịch làm việc/nghỉ phép -> 403', r.s === 403, r);
  r = await api('POST', '/appointments/' + code + '/start', D, {}); T('bác sĩ bị tắt Khám và ghi hồ sơ -> 403', r.s === 403, r);
  r = await api('GET', '/appointments/doctor', D); const s1 = await api('GET', '/snapshot', D); T('bác sĩ bị tắt Xem lịch khám -> 403 + snapshot không có lịch hẹn', r.s === 403 && s1.j.appts.length === 0, s1.j.perms);
  r = await api('PUT', '/admin/role-permissions/doctor', A, { perms: ['lich_kham', 'ghi_ho_so', 'lich_lam_viec'] }); r = await api('GET', '/appointments/doctor', D); T('bật lại quyền bác sĩ -> dùng được ngay', r.s === 200, r);
  r = await api('PUT', '/admin/role-permissions/doctor', A, { perms: ['khong_co'] }); T('quyền không hợp lệ bị từ chối 400', r.s === 400, r);
  r = await api('PUT', '/admin/permissions/admin@gmail.com', A, { perms: [] }); T('không sửa được quản trị tối cao', r.s === 400, r);
  r = await api('GET', '/admin/permissions', P); T('bệnh nhân gọi API admin -> 403', r.s === 403, r);
  console.log('\n' + (fails ? fails + ' LỖI / ' + n : 'TẤT CẢ ' + n + ' KIỂM TRA ĐỀU QUA'));
  process.exit(fails ? 1 : 0);
})();
