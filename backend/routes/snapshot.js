/* GET /api/snapshot  — gói dữ liệu theo vai trò cho giao diện (frontend/assets/js/store.js đọc gói này vào bộ nhớ).
   Quy tắc phân quyền nằm Ở ĐÂY: bệnh nhân chỉ nhận lịch hẹn/chat của mình, bác sĩ nhận lịch của mình + hồ sơ bệnh nhân
   của mình, admin nhận tất cả. Ai cũng nhận "busy" (chỉ giờ bận, không có tên) để tính giờ trống. */
const router = require('express').Router();
const jwt = require('jsonwebtoken');
const db = require('../db');
const { wrap } = require('../middleware/auth');
const { permsOf, rolePermsOf } = require('../lib/perms');
const { fmtDate } = require('../lib/slots');

const DAYS6 = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const ms = (s) => (s ? new Date(String(s).replace(' ', 'T')).getTime() : undefined);
const gridNames = (rows) => { const w = {}; DAYS6.forEach((d) => { w[d] = { m: false, a: false }; }); rows.forEach((r) => { if (r.lam_viec) w[DAYS6[r.thu - 1]][r.buoi] = true; }); return w; };

const APPT = `SELECT a.ma, a.benh_nhan_id, a.ten_benh_nhan, a.so_dien_thoai, a.bac_si_id, d.ten AS doctor, a.dich_vu_ma, s.ten AS svc_name, a.ngay_hen, a.phut_bat_dau, a.phut_ket_thuc,
  a.trang_thai, a.nguon, a.ghi_chu, a.ly_do_huy, a.nguoi_huy, a.tu_choi_huy, a.so_lan_doi, a.doi_tu_ngay, a.doi_tu_phut, a.nguoi_doi, a.ly_do_doi, a.thoi_diem_doi,
  a.bat_dau_kham_luc, a.chan_doan, a.dieu_tri, a.dan_do, a.tai_kham, a.phi_kham, a.da_thanh_toan, a.hinh_thuc_tt, a.thanh_toan_luc, a.ngay_tao, a.ngay_cap_nhat
  FROM lich_hen a JOIN bac_si d ON d.id=a.bac_si_id JOIN dich_vu s ON s.ma=a.dich_vu_ma`;
const shapeAppt = (r) => ({
  id: r.ma, patientId: r.benh_nhan_id, patient: r.ten_benh_nhan, phone: r.so_dien_thoai || '', doctorId: r.bac_si_id, doctor: r.doctor, svc: r.dich_vu_ma, svcName: r.svc_name,
  date: r.ngay_hen, start: r.phut_bat_dau, end: r.phut_ket_thuc, status: r.trang_thai, source: r.nguon, note: r.ghi_chu || '', reason: r.ly_do_huy || '',
  cancelBy: r.nguoi_huy || undefined, cancelDenied: !!r.tu_choi_huy, cancelApproved: r.trang_thai === 'Đã hủy' && r.nguoi_huy === 'patient',
  movedCount: r.so_lan_doi, moved: r.thoi_diem_doi ? { from: { date: r.doi_tu_ngay, start: r.doi_tu_phut }, by: r.nguoi_doi, why: r.ly_do_doi || '', at: ms(r.thoi_diem_doi) } : undefined,
  startedAt: ms(r.bat_dau_kham_luc), diagnosis: r.chan_doan || undefined, treatment: r.dieu_tri || undefined, advice: r.dan_do || undefined, revisit: r.tai_kham || undefined,
  fee: r.phi_kham === null ? undefined : r.phi_kham, paid: !!r.da_thanh_toan, payMethod: r.hinh_thuc_tt || undefined, paidAt: ms(r.thanh_toan_luc),
  created: String(r.ngay_tao).slice(0, 10), updated: ms(r.ngay_cap_nhat)
});
const shapeProfile = (u) => ({ id: u.id, code: u.ma, name: u.ho_ten, email: u.email || '', phone: u.so_dien_thoai || '', gender: u.gioi_tinh || '', dob: u.ngay_sinh || '', addr: u.dia_chi || '', blood: u.nhom_mau || '', allergy: u.di_ung || '' });
const leaveId = (id) => 'NP-' + String(id).padStart(3, '0');

router.get('/snapshot', wrap(async (req, res) => {
  let user = null;
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) { try { user = jwt.verify(h.slice(7), process.env.JWT_SECRET); } catch (e) { return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn.' }); } }
  if (user && user.role === 'patient' && !user.patientId) return res.status(401).json({ error: 'Phiên đăng nhập đã cũ. Vui lòng đăng nhập lại.' });
  const today = fmtDate(new Date()), out = { now: Date.now(), catalog: {}, schedules: {}, leaves: [], appts: [], busy: [], chat: {}, accounts: [], reads: {}, profiles: {}, perms: [] };

  // --- danh mục (ai cũng xem được): thông tin phòng khám, ý nổi bật, dịch vụ, bác sĩ — TẤT CẢ đọc từ database ---
  const [[cl]] = await db.query('SELECT * FROM phong_kham WHERE id=1');
  out.catalog.clinic = cl ? { name: cl.ten, slogan: cl.khau_hieu, address: cl.dia_chi, phone: cl.so_dien_thoai, email: cl.email, hours: String(cl.gio_lam_viec).split('\n') } : null;
  const [hl] = await db.query('SELECT tieu_de, noi_dung, bieu_tuong FROM diem_noi_bat ORDER BY thu_tu, id');
  out.catalog.highlights = hl.map((h) => ({ title: h.tieu_de, text: h.noi_dung, icon: h.bieu_tuong }));
  const [svcs] = await db.query('SELECT * FROM dich_vu ORDER BY ma');
  out.catalog.services = svcs.map((s) => ({ code: s.ma, name: s.ten, spec: s.chuyen_khoa, min: s.thoi_luong_phut, dur: s.thoi_luong_chu, price: s.gia_chu, desc: s.mo_ta || '', benefit: s.loi_ich || '', steps: s.quy_trinh || '', care: s.cham_soc_sau || '', suit: s.phu_hop || '', active: !!s.hoat_dong }));
  const [docs] = await db.query('SELECT * FROM bac_si ORDER BY id');
  const [ds] = await db.query('SELECT bac_si_id, dich_vu_ma FROM bac_si_dich_vu ORDER BY dich_vu_ma');
  const [def0] = await db.query('SELECT bac_si_id, thu, buoi FROM ca_mac_dinh ORDER BY thu, buoi');
  out.catalog.doctors = docs.map((d) => ({ id: d.id, name: d.ten, major: d.chuyen_mon, photo: d.anh || '', gender: d.gioi_tinh || '', age: d.tuoi, years: d.nam_kinh_nghiem, intro: d.gioi_thieu || '', introShort: d.gioi_thieu_ngan || '',
    active: !!d.hoat_dong, svcCodes: ds.filter((x) => x.bac_si_id === d.id).map((x) => x.dich_vu_ma), shifts: def0.filter((x) => x.bac_si_id === d.id).map((x) => [x.thu, x.buoi]) }));
  if (!user) return res.json(out);

  // --- lịch làm việc của mọi bác sĩ (cần để tính giờ trống) ---
  const [def] = await db.query('SELECT bac_si_id, thu, buoi, 1 AS lam_viec FROM ca_mac_dinh');
  const [wk] = await db.query('SELECT bac_si_id, tuan_bat_dau, thu, buoi, lam_viec FROM ca_theo_tuan WHERE tuan_bat_dau >= DATE_SUB(?, INTERVAL 14 DAY)', [today]);
  docs.forEach((d) => {
    out.schedules[d.id] = { week: gridNames(def.filter((r) => r.bac_si_id === d.id)), weeks: {} };
    const weeks = [...new Set(wk.filter((r) => r.bac_si_id === d.id).map((r) => r.tuan_bat_dau))];
    weeks.forEach((w) => { out.schedules[d.id].weeks[w] = gridNames(wk.filter((r) => r.bac_si_id === d.id && r.tuan_bat_dau === w)); });
  });

  // --- nghỉ phép: admin thấy hết; bác sĩ thấy đơn của mình; còn lại chỉ thấy các ca nghỉ ĐÃ DUYỆT (không kèm lý do) ---
  const [lv] = await db.query('SELECT l.id, l.bac_si_id, d.ten AS doctor, l.ngay_nghi, l.ca, l.loai, l.ly_do, l.trang_thai, l.ghi_chu_admin, l.ngay_tao, l.ngay_duyet FROM don_nghi l JOIN bac_si d ON d.id=l.bac_si_id WHERE l.ngay_nghi >= DATE_SUB(?, INTERVAL 30 DAY) ORDER BY l.ngay_nghi', [today]);
  out.leaves = lv.filter((l) => user.role === 'admin' || l.trang_thai === 'Đã duyệt' || (user.role === 'doctor' && l.bac_si_id === user.doctorId))
    .map((l) => { const full = user.role === 'admin' || (user.role === 'doctor' && l.bac_si_id === user.doctorId);
      return { id: leaveId(l.id), doctor: l.doctor, date: l.ngay_nghi, shift: l.ca, type: l.loai, reason: full ? l.ly_do : '', status: l.trang_thai, note: full ? (l.ghi_chu_admin || '') : '', created: ms(l.ngay_tao), decided: ms(l.ngay_duyet), by: 'doctor' }; });

  // --- giờ bận của mọi bác sĩ (ẩn danh) ---
  const [busy] = await db.query("SELECT a.ma, d.ten AS doctor, a.ngay_hen, a.phut_bat_dau, a.phut_ket_thuc FROM lich_hen a JOIN bac_si d ON d.id=a.bac_si_id WHERE a.trang_thai IN ('Đã xác nhận','Chờ duyệt hủy') AND a.ngay_hen >= ?", [today]);
  out.busy = busy.map((b) => ({ id: b.ma, doctor: b.doctor, date: b.ngay_hen, start: b.phut_bat_dau, end: b.phut_ket_thuc }));

  // --- lịch hẹn theo vai trò ---
  let rows, profileUsers = [];
  if (user.role === 'admin') {
    // PHÂN QUYỀN: quản trị chỉ nhận phần dữ liệu thuộc chức năng mình được cấp (server cắt bớt, không chỉ ẩn nút ở giao diện)
    const perms = out.perms = await permsOf(user.id), has = (...c) => c.some((x) => perms.includes(x));
    rows = has('appointments', 'payments', 'reports', 'patients', 'schedules') ? (await db.query(APPT + ' ORDER BY a.ngay_hen DESC, a.phut_bat_dau DESC LIMIT 5000'))[0] : [];
    if (has('patients', 'appointments')) [profileUsers] = await db.query('SELECT b.*, u.email FROM benh_nhan b LEFT JOIN nguoi_dung u ON u.id=b.nguoi_dung_id ORDER BY b.id');
    if (has('accounts')) {
      const [acc] = await db.query('SELECT email, vai_tro, ho_ten, so_dien_thoai, bi_khoa FROM nguoi_dung ORDER BY vai_tro, ho_ten');
      out.accounts = acc.map((a) => ({ email: a.email, role: a.vai_tro, name: a.ho_ten, phone: a.so_dien_thoai || '', locked: !!a.bi_khoa }));
    }
  } else if (user.role === 'doctor') {
    out.perms = await rolePermsOf('doctor');
    [rows] = await db.query(APPT + ' WHERE a.bac_si_id=? OR a.benh_nhan_id IN (SELECT benh_nhan_id FROM lich_hen WHERE bac_si_id=? AND benh_nhan_id IS NOT NULL) ORDER BY a.ngay_hen DESC, a.phut_bat_dau DESC LIMIT 1000', [user.doctorId, user.doctorId]);
    const ids = [...new Set(rows.map((r) => r.benh_nhan_id).filter(Boolean))];
    if (ids.length) [profileUsers] = await db.query('SELECT b.*, u.email FROM benh_nhan b LEFT JOIN nguoi_dung u ON u.id=b.nguoi_dung_id WHERE b.id IN (?)', [ids]);
    // bác sĩ chỉ xem hồ sơ khám của bệnh nhân khác khi đã hoàn thành; lịch còn lại của bác sĩ khác bị lược bỏ
    rows = rows.filter((r) => r.bac_si_id === user.doctorId || r.trang_thai === 'Hoàn thành');
    if (!out.perms.includes('lich_kham')) { rows = []; profileUsers = []; }      // nhóm bác sĩ bị tắt "Xem lịch khám": máy chủ không gửi lịch hẹn
  } else {
    out.perms = await rolePermsOf('patient');
    [rows] = await db.query(APPT + ' WHERE a.benh_nhan_id=? ORDER BY a.ngay_hen DESC, a.phut_bat_dau DESC', [user.patientId]);
    const [[me]] = await db.query('SELECT b.*, u.email FROM benh_nhan b LEFT JOIN nguoi_dung u ON u.id=b.nguoi_dung_id WHERE b.id=?', [user.patientId]); profileUsers = [me];
  }
  if (user.role === 'doctor') { const [[me]] = await db.query('SELECT so_dien_thoai FROM nguoi_dung WHERE id=?', [user.id]); out.profiles[user.name] = { phone: (me && me.so_dien_thoai) || '' }; }
  out.appts = rows.map(shapeAppt);
  if (user.role === 'patient' && !out.perms.includes('xem_ho_so'))      // bị tắt "Xem hồ sơ khám": cắt chẩn đoán, điều trị, dặn dò, chi phí
    out.appts.forEach((a) => { delete a.diagnosis; delete a.treatment; delete a.advice; delete a.revisit; delete a.fee; delete a.paid; delete a.payMethod; delete a.paidAt; });
  profileUsers.forEach((u) => { out.profiles[u.ho_ten] = shapeProfile(u); });

  // --- chat ---
  if (user.role === 'patient' && out.perms.includes('chat')) {
    const [[c]] = await db.query('SELECT chuyen_nhan_vien, admin_chua_doc FROM hoi_thoai WHERE benh_nhan_id=?', [user.patientId]);
    let [m] = await db.query('SELECT nguoi_gui AS `from`, noi_dung AS text, ngay_tao FROM tin_nhan WHERE benh_nhan_id=? ORDER BY id', [user.patientId]);
    if (!m.length) { await require('./chat').welcome(user.patientId); [m] = await db.query('SELECT nguoi_gui AS `from`, noi_dung AS text, ngay_tao FROM tin_nhan WHERE benh_nhan_id=? ORDER BY id', [user.patientId]); }
    out.chat[user.name] = { handoff: !!(c && c.chuyen_nhan_vien), unread: !!(c && c.admin_chua_doc), msgs: m.map((x) => ({ from: x.from, text: x.text, t: ms(x.ngay_tao) })) };
  } else if (user.role === 'admin' && out.perms.includes('chat')) {
    const [cs] = await db.query('SELECT c.benh_nhan_id, u.ho_ten, c.chuyen_nhan_vien, c.admin_chua_doc FROM hoi_thoai c JOIN benh_nhan u ON u.id=c.benh_nhan_id');
    const [ms2] = await db.query('SELECT benh_nhan_id, nguoi_gui AS `from`, noi_dung AS text, ngay_tao FROM tin_nhan ORDER BY id');
    cs.forEach((c) => { out.chat[c.ho_ten] = { patientId: c.benh_nhan_id, handoff: !!c.chuyen_nhan_vien, unread: !!c.admin_chua_doc, msgs: ms2.filter((x) => x.benh_nhan_id === c.benh_nhan_id).map((x) => ({ from: x.from, text: x.text, t: ms(x.ngay_tao) })) }; });
  }

  // --- thông báo đã đọc ---
  const [rd] = await db.query('SELECT ma_thong_bao FROM thong_bao_da_doc WHERE nguoi_dung_id=?', [user.id]);
  rd.forEach((r) => { out.reads[r.ma_thong_bao] = true; });
  res.json(out);
}));
module.exports = router;
