/* Nạp dữ liệu mẫu từ seed-data.js (thông tin phòng khám, 12 dịch vụ, 16 bác sĩ + lịch làm việc) và tài khoản demo (mật khẩu 123456).
   Chạy: node seed.js   (1 lần trên database trống). Sau đó web đọc mọi thứ từ database. */
require('dotenv').config();
const fs = require('fs'), vm = require('vm'), bcrypt = require('bcryptjs'), db = require('./db');
const { taoBenhNhan } = require('./lib/benhnhan');
const { clinic, highlights, services: SERVICES, doctors: DOCTORS } = require('./seed-data');
const noTone = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const priceFrom = (p) => { const m = p.match(/[\d.]+/); return m ? parseInt(m[0].replace(/\./g, ''), 10) : 0; };

(async () => {
  await db.query('INSERT INTO phong_kham (id, ten, khau_hieu, dia_chi, so_dien_thoai, email, gio_lam_viec) VALUES (1,?,?,?,?,?,?)', [clinic.name, clinic.slogan, clinic.address, clinic.phone, clinic.email, clinic.hours.join('\n')]);
  for (let i = 0; i < highlights.length; i++) await db.query('INSERT INTO diem_noi_bat (thu_tu, tieu_de, noi_dung, bieu_tuong) VALUES (?,?,?,?)', [i + 1, highlights[i].title, highlights[i].text, highlights[i].icon]);
  const pw = await bcrypt.hash('123456', 10);
  const user = async (email, role, name, phone) => (await db.query('INSERT INTO nguoi_dung (email, mat_khau_ma_hoa, vai_tro, ho_ten, so_dien_thoai) VALUES (?,?,?,?,?)', [email, pw, role, name, phone || null]))[0].insertId;
  const minhAnh = await user('minhanh@gmail.com', 'patient', 'Nguyễn Minh Anh', '0905123456');
  const bnMinhAnh = (await taoBenhNhan(db, { nguoiDungId: minhAnh, ten: 'Nguyễn Minh Anh', sdt: '0905123456', gioiTinh: 'Nữ', ngaySinh: '1998-05-12', diaChi: 'Hòa Khánh, Đà Nẵng', nhomMau: 'O', diUng: 'Không có' })).id;   // hồ sơ bệnh nhân BN0001
  const sa = await user('admin@gmail.com', 'admin', 'Quản trị viên');
  await db.query('UPDATE nguoi_dung SET la_toi_cao=1 WHERE id=?', [sa]);                       // quản trị tối cao: đủ mọi quyền

  for (const s of SERVICES)
    await db.query('INSERT INTO dich_vu (ma, ten, chuyen_khoa, thoi_luong_phut, thoi_luong_chu, gia_chu, gia_tu, mo_ta, loi_ich, quy_trinh, cham_soc_sau, phu_hop) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [s.code, s.name, s.spec, s.min, s.dur, s.price, priceFrom(s.price), s.desc, s.benefit, s.steps, s.care, s.suit]);

  const taken = new Set();
  for (const d of DOCTORS) {
    const w = noTone(d.name.replace(/^BS\.\s*/, '')).split(' '); let email = 'bs.' + w[w.length - 1]; if (taken.has(email)) email += '.' + w[0][0]; taken.add(email);
    const uid = await user(email + '@gmail.com', 'doctor', d.name);
    await db.query('INSERT INTO bac_si (id, nguoi_dung_id, ten, chuyen_mon, anh, gioi_tinh, tuoi, nam_kinh_nghiem, gioi_thieu) VALUES (?,?,?,?,?,?,?,?,?)', [d.id, uid, d.name, d.major, d.photo ? 'doctor/' + d.photo : null, d.gender, d.age, d.years, d.intro]);
    for (const code of d.svcCodes) await db.query('INSERT INTO bac_si_dich_vu (bac_si_id, dich_vu_ma) VALUES (?,?)', [d.id, code]);
    for (const [weekday, ses] of d.shifts) await db.query('INSERT INTO ca_mac_dinh (bac_si_id, thu, buoi) VALUES (?,?,?)', [d.id, weekday, ses]);
  }
  /* Vài lịch hẹn mẫu cho BS. Nguyễn Hà An (làm cả 6 ngày, 2 ca): 1 lịch đã khám + đã thu tiền, 1 lịch sắp tới */
  const dayISO = (n) => { const d = new Date(); d.setDate(d.getDate() + n); while (d.getDay() === 0) d.setDate(d.getDate() + (n < 0 ? -1 : 1)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const AN_ID = DOCTORS.find((d) => d.name === 'BS. Nguyễn Hà An').id;
  const demo = async (date, start, code, status, extra) => {
    const sv = SERVICES.find((s) => s.code === code), [r] = await db.query('INSERT INTO lich_hen (benh_nhan_id, ten_benh_nhan, so_dien_thoai, bac_si_id, dich_vu_ma, ngay_hen, phut_bat_dau, phut_ket_thuc, trang_thai, nguon, ghi_chu) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [bnMinhAnh, 'Nguyễn Minh Anh', '0905123456', AN_ID, code, date, start, start + sv.min, status, 'online', 'Dữ liệu mẫu']);
    await db.query('UPDATE lich_hen SET ma=? WHERE id=?', ['LH-' + (1000 + r.insertId), r.insertId]);
    if (extra) await db.query('UPDATE lich_hen SET chan_doan=?, dieu_tri=?, dan_do=?, phi_kham=?, da_thanh_toan=1, hinh_thuc_tt=?, thanh_toan_luc=NOW() WHERE id=?', [...extra, r.insertId]);
  };
  await demo(dayISO(-14), 510, 'DV02', 'Hoàn thành', ['Vôi răng độ 2, viêm nướu nhẹ', 'Cạo vôi siêu âm, đánh bóng', 'Dùng chỉ nha khoa hằng ngày. Tái khám sau 6 tháng.', 300000, 'Chuyển khoản']);
  await demo(dayISO(2), 540, 'DV01', 'Đã xác nhận');
  console.log('Đã nạp xong. Đăng nhập thử: minhanh@gmail.com / admin@gmail.com / bs.an@gmail.com (mật khẩu 123456)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
