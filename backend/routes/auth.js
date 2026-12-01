const router = require('express').Router();
const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const db = require('../db');
const { wrap, HttpError } = require('../middleware/auth');
const { taoBenhNhan } = require('../lib/benhnhan');

const sign = (u, doctorId, patientId) => jwt.sign({ id: u.id, role: u.vai_tro, name: u.ho_ten, email: u.email, doctorId: doctorId || null, patientId: patientId || null }, process.env.JWT_SECRET, { expiresIn: '8h' });

router.post('/register', wrap(async (req, res) => {
  const { fullName, phone, email, password } = req.body || {};
  if (!fullName || fullName.trim().length < 2) throw new HttpError(400, 'Vui lòng nhập họ tên.');
  if (!/^0\d{9}$/.test(String(phone || '').replace(/\s/g, ''))) throw new HttpError(400, 'Số điện thoại gồm 10 số, bắt đầu bằng 0.');
  if (!/^\S+@\S+\.\S+$/.test(email || '')) throw new HttpError(400, 'Email không hợp lệ.');
  if (!password || password.length < 6) throw new HttpError(400, 'Mật khẩu tối thiểu 6 ký tự.');
  const [dup] = await db.query('SELECT id FROM nguoi_dung WHERE email=?', [email.toLowerCase()]);
  if (dup.length) throw new HttpError(409, 'Email này đã được đăng ký.');
  const hash = await bcrypt.hash(password, 10);
  const [u] = await db.query("INSERT INTO nguoi_dung (email, mat_khau_ma_hoa, vai_tro, ho_ten, so_dien_thoai) VALUES (?,?, 'patient', ?, ?)", [email.toLowerCase(), hash, fullName.trim(), phone]);
  const bn = await taoBenhNhan(db, { nguoiDungId: u.insertId, ten: fullName.trim(), sdt: phone });       // đăng ký tài khoản = tạo luôn hồ sơ bệnh nhân (mã BN)
  res.json({ ok: true, code: bn.ma });
}));

router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  const [[u]] = await db.query('SELECT * FROM nguoi_dung WHERE email=?', [String(email || '').toLowerCase()]);
  // luôn báo chung một câu để người lạ không dò được email nào tồn tại
  if (!u || !(await bcrypt.compare(password || '', u.mat_khau_ma_hoa))) throw new HttpError(401, 'Email hoặc mật khẩu không đúng.');
  if (u.bi_khoa) throw new HttpError(403, 'Tài khoản đang bị khóa. Vui lòng liên hệ phòng khám.');
  let doctorId = null, patientId = null;
  if (u.vai_tro === 'doctor') { const [[d]] = await db.query('SELECT id FROM bac_si WHERE nguoi_dung_id=?', [u.id]); doctorId = d && d.id; }
  if (u.vai_tro === 'patient') {      // tài khoản bệnh nhân luôn có hồ sơ bệnh nhân; nếu thiếu (tạo tay trong pgAdmin) thì tự tạo
    let [[b]] = await db.query('SELECT id FROM benh_nhan WHERE nguoi_dung_id=?', [u.id]);
    if (!b) b = { id: (await taoBenhNhan(db, { nguoiDungId: u.id, ten: u.ho_ten, sdt: u.so_dien_thoai })).id };
    patientId = b.id;
  }
  res.json({ token: sign(u, doctorId, patientId), user: { name: u.ho_ten, role: u.vai_tro, email: u.email, doctorId, patientId } });
}));

/* QUÊN MẬT KHẨU - bản học tập (khớp giao diện hiện tại: nhập email + mật khẩu mới).
   Khi chạy thật phải đổi: gửi email chứa liên kết có mã dùng một lần (hạn 15 phút, ví dụ bằng nodemailer),
   người dùng bấm liên kết rồi mới được đặt mật khẩu mới. Nếu để như dưới đây, ai biết email cũng đổi được mật khẩu. */
router.post('/forgot', wrap(async (req, res) => {
  const { email, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) throw new HttpError(400, 'Mật khẩu mới tối thiểu 6 ký tự.');
  const [[u]] = await db.query('SELECT id, bi_khoa FROM nguoi_dung WHERE email=?', [String(email || '').toLowerCase()]);
  if (!u) throw new HttpError(404, 'Không tìm thấy tài khoản với email này.');
  if (u.bi_khoa) throw new HttpError(403, 'Tài khoản đang bị khóa.');
  await db.query('UPDATE nguoi_dung SET mat_khau_ma_hoa=? WHERE id=?', [await bcrypt.hash(newPassword, 10), u.id]);
  res.json({ ok: true });
}));
module.exports = router;
