/* Hồ sơ bệnh nhân, thông báo đã đọc, quản lý tài khoản (admin), hủy đơn nghỉ của bác sĩ */
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { auth, wrap, HttpError, can, allow } = require('../middleware/auth');
const { taoBenhNhan } = require('../lib/benhnhan');

/* Bệnh nhân sửa thông tin cá nhân. Đổi tên thì đồng bộ tên trên các lịch hẹn của chính mình. */
router.put('/profile', auth('patient'), wrap(async (req, res) => {
  const b = req.body || {}, name = String(b.name || '').trim(), phone = String(b.phone || '').replace(/[\s.\-]/g, '');
  if (name.length < 2) throw new HttpError(400, 'Vui lòng nhập họ tên.');
  if (phone && !/^0\d{9}$/.test(phone)) throw new HttpError(400, 'Số điện thoại gồm 10 số, bắt đầu bằng 0.');
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(b.dob || '') ? b.dob : null;
  await db.query('UPDATE benh_nhan SET ho_ten=?, so_dien_thoai=?, gioi_tinh=?, ngay_sinh=?, dia_chi=?, nhom_mau=?, di_ung=? WHERE id=?',
    [name, phone || null, b.gender || null, dob, b.addr || null, b.blood || null, b.allergy || null, req.user.patientId]);
  await db.query('UPDATE nguoi_dung SET ho_ten=?, so_dien_thoai=? WHERE id=?', [name, phone || null, req.user.id]);      // tài khoản đồng bộ tên + số điện thoại với hồ sơ
  await db.query('UPDATE lich_hen SET ten_benh_nhan=?, so_dien_thoai=? WHERE benh_nhan_id=?', [name, phone || null, req.user.patientId]);
  res.json({ ok: true, name });
}));

/* Bác sĩ sửa số điện thoại + giới thiệu ngắn của chính mình */
router.put('/doctor/profile', auth('doctor'), wrap(async (req, res) => {
  const phone = String((req.body || {}).phone || '').replace(/[\s.\-]/g, ''), intro = String((req.body || {}).intro || '').trim().slice(0, 300);
  if (phone && !/^0\d{9}$/.test(phone)) throw new HttpError(400, 'Số điện thoại gồm 10 số, bắt đầu bằng 0.');
  await db.query('UPDATE nguoi_dung SET so_dien_thoai=? WHERE id=?', [phone || null, req.user.id]);
  await db.query('UPDATE bac_si SET gioi_thieu_ngan=? WHERE id=?', [intro || null, req.user.doctorId]);
  res.json({ ok: true });
}));

/* Ghi nhớ thông báo nào đã đọc (nội dung thông báo được tạo từ dữ liệu, không lưu) */
router.post('/notif/read', auth(), wrap(async (req, res) => {
  const keys = (Array.isArray((req.body || {}).keys) ? req.body.keys : []).map((k) => String(k).slice(0, 60)).slice(0, 200);
  for (const k of keys) await db.query('INSERT IGNORE INTO thong_bao_da_doc (nguoi_dung_id, ma_thong_bao) VALUES (?,?)', [req.user.id, k]);
  res.json({ ok: true });
}));

/* ---- Admin: tài khoản ---- */
router.post('/admin/accounts', auth('admin'), can('accounts'), wrap(async (req, res) => {
  const { email, password, role, name, phone } = req.body || {};
  if (!['patient', 'doctor', 'admin'].includes(role)) throw new HttpError(400, 'Vai trò không hợp lệ.');
  if (!/^\S+@\S+\.\S+$/.test(email || '')) throw new HttpError(400, 'Email không hợp lệ.');
  if (!password || password.length < 6) throw new HttpError(400, 'Mật khẩu tối thiểu 6 ký tự.');
  if (!String(name || '').trim()) throw new HttpError(400, 'Vui lòng nhập họ tên.');
  const [dup] = await db.query('SELECT id FROM nguoi_dung WHERE email=?', [email.toLowerCase()]);
  if (dup.length) throw new HttpError(409, 'Email này đã có tài khoản.');
  let doc = null;
  if (role === 'doctor') {   // tài khoản bác sĩ phải gắn với một bác sĩ có sẵn trong danh sách (tên trùng) và chưa có tài khoản
    [[doc]] = await db.query('SELECT id FROM bac_si WHERE ten=? AND nguoi_dung_id IS NULL', [name.trim()]);
    if (!doc) throw new HttpError(400, 'Không có bác sĩ nào tên này đang thiếu tài khoản. Hãy nhập đúng tên trong danh sách bác sĩ.');
  }
  const [r] = await db.query('INSERT INTO nguoi_dung (email, mat_khau_ma_hoa, vai_tro, ho_ten, so_dien_thoai) VALUES (?,?,?,?,?)', [email.toLowerCase(), await bcrypt.hash(password, 10), role, name.trim(), phone || null]);
  if (doc) await db.query('UPDATE bac_si SET nguoi_dung_id=? WHERE id=?', [r.insertId, doc.id]);
  if (role === 'patient') await taoBenhNhan(db, { nguoiDungId: r.insertId, ten: name.trim(), sdt: phone || null });       // tài khoản bệnh nhân luôn kèm hồ sơ bệnh nhân
  res.json({ ok: true });
}));
router.patch('/admin/accounts/:email', auth('admin'), can('accounts'), wrap(async (req, res) => {
  const [[u]] = await db.query('SELECT id, vai_tro FROM nguoi_dung WHERE email=?', [req.params.email.toLowerCase()]);
  if (!u) throw new HttpError(404, 'Không tìm thấy tài khoản.');
  if (u.id === req.user.id) throw new HttpError(400, 'Không thể tự khóa tài khoản của chính mình.');
  const [[sp]] = await db.query('SELECT la_toi_cao FROM nguoi_dung WHERE id=?', [u.id]); if (sp && sp.la_toi_cao) throw new HttpError(400, 'Không thể khóa quản trị tối cao.');
  await db.query('UPDATE nguoi_dung SET bi_khoa=? WHERE id=?', [req.body.locked ? 1 : 0, u.id]);
  res.json({ ok: true });
}));
router.post('/admin/accounts/:email/reset-password', auth('admin'), can('accounts'), wrap(async (req, res) => {
  const pw = String((req.body || {}).password || '123456');
  if (pw.length < 6) throw new HttpError(400, 'Mật khẩu tối thiểu 6 ký tự.');
  const [r] = await db.query('UPDATE nguoi_dung SET mat_khau_ma_hoa=? WHERE email=?', [await bcrypt.hash(pw, 10), req.params.email.toLowerCase()]);
  if (!r.affectedRows) throw new HttpError(404, 'Không tìm thấy tài khoản.');
  res.json({ ok: true });
}));

/* ---- Bác sĩ rút đơn nghỉ còn "Chờ duyệt" (id dạng NP-003 hoặc 3) ---- */
router.delete('/leaves/:id', auth('doctor'), allow('lich_lam_viec'), wrap(async (req, res) => {
  const id = parseInt(String(req.params.id).replace(/\D/g, ''), 10);
  const [r] = await db.query("DELETE FROM don_nghi WHERE id=? AND bac_si_id=? AND trang_thai='Chờ duyệt'", [id, req.user.doctorId]);
  if (!r.affectedRows) throw new HttpError(400, 'Không rút được: đơn không tồn tại hoặc đã được xử lý.');
  res.json({ ok: true });
}));
module.exports = router;
