/* Bệnh nhân = hồ sơ người đi khám (bảng benh_nhan), tách khỏi tài khoản đăng nhập (nguoi_dung).
   - taoBenhNhan: thêm hồ sơ mới và gán mã BN0001, BN0002...
   - timHoacTao : dùng cho admin đặt lịch hộ khách gọi điện: cùng họ tên + số điện thoại thì dùng lại hồ sơ cũ, chưa có thì tạo (chưa có tài khoản). */
const db = require('../db');
async function taoBenhNhan(conn, { nguoiDungId = null, ten, sdt = null, gioiTinh = null, ngaySinh = null, diaChi = null, nhomMau = null, diUng = null }) {
  const [r] = await conn.query('INSERT INTO benh_nhan (nguoi_dung_id, ho_ten, so_dien_thoai, gioi_tinh, ngay_sinh, dia_chi, nhom_mau, di_ung) VALUES (?,?,?,?,?,?,?,?)',
    [nguoiDungId, ten, sdt, gioiTinh, ngaySinh, diaChi, nhomMau, diUng]);
  const ma = 'BN' + String(r.insertId).padStart(4, '0');
  await conn.query('UPDATE benh_nhan SET ma=? WHERE id=?', [ma, r.insertId]);
  return { id: r.insertId, ma };
}
async function timHoacTao(conn, ten, sdt) {
  const [[b]] = await conn.query('SELECT id FROM benh_nhan WHERE so_dien_thoai=? AND LOWER(ho_ten)=LOWER(?) ORDER BY id LIMIT 1', [sdt, ten]);
  return b ? b.id : (await taoBenhNhan(conn, { ten, sdt })).id;
}
module.exports = { taoBenhNhan, timHoacTao };
