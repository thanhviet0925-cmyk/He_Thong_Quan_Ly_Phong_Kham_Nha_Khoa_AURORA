/* PHÂN QUYỀN cho nhóm "Quản trị". Mỗi quyền = quyền dùng một chức năng trong trang admin.
   - Quản trị tối cao (users.la_toi_cao = 1): luôn có mọi quyền, không ai sửa được.
   - Quản trị khác (admin phụ): chỉ có các quyền được tick ở trang "Phân quyền" (bảng admin_permissions). */
const db = require('../db');
const MODULES = [
  { code: 'appointments', label: 'Quản lý lịch hẹn', hint: 'Xem, tạo, hủy, đổi lịch, duyệt yêu cầu hủy' },
  { code: 'patients', label: 'Quản lý bệnh nhân', hint: 'Xem danh sách và hồ sơ bệnh nhân' },
  { code: 'doctors', label: 'Quản lý bác sĩ', hint: 'Tạm ngưng / mở lại bác sĩ' },
  { code: 'schedules', label: 'Quản lý lịch làm việc', hint: 'Sửa lịch tuần, duyệt đơn nghỉ phép' },
  { code: 'services', label: 'Quản lý dịch vụ', hint: 'Sửa giá, tạm ngưng dịch vụ' },
  { code: 'payments', label: 'Thanh toán', hint: 'Xem và thu tiền khám' },
  { code: 'chat', label: 'Quản lý Chat Box', hint: 'Trả lời bệnh nhân khi bot chuyển sang nhân viên' },
  { code: 'reports', label: 'Báo cáo thống kê', hint: 'Xem doanh thu và số liệu' },
  { code: 'accounts', label: 'Quản lý tài khoản', hint: 'Tạo, khóa, đặt lại mật khẩu' },
  { code: 'roles', label: 'Phân quyền', hint: 'Cấp / thu hồi quyền của quản trị viên khác' }
];
const ALL = MODULES.map((m) => m.code);
/* Phân quyền theo VAI TRÒ cho bệnh nhân và bác sĩ: quản trị tối cao bật/tắt từng chức năng cho cả nhóm.
   Lưu ở bảng quyen_bi_tat (dòng có mặt = chức năng đang tắt). Bảng trống = mọi chức năng đều bật. */
const ROLE_MODULES = {
  patient: [
    { code: 'dat_lich', label: 'Đặt lịch khám', hint: 'Chọn dịch vụ, bác sĩ, giờ trống để đặt lịch' },
    { code: 'doi_huy_lich', label: 'Đổi / hủy lịch hẹn', hint: 'Tự đổi giờ hoặc gửi yêu cầu hủy lịch của mình' },
    { code: 'xem_ho_so', label: 'Xem hồ sơ khám bệnh', hint: 'Xem chẩn đoán, điều trị, dặn dò và chi phí' },
    { code: 'chat', label: 'Chat Box hỗ trợ', hint: 'Hỏi bot và nhắn nhân viên phòng khám' }
  ],
  doctor: [
    { code: 'lich_kham', label: 'Xem lịch khám', hint: 'Lịch khám hôm nay và danh sách lịch hẹn của mình' },
    { code: 'ghi_ho_so', label: 'Khám và ghi hồ sơ', hint: 'Bắt đầu khám, ghi chẩn đoán, nhập chi phí' },
    { code: 'lich_lam_viec', label: 'Lịch làm việc và nghỉ phép', hint: 'Xem lịch làm việc, gửi và hủy đơn xin nghỉ' }
  ]
};
const ROLE_LABELS = { patient: 'Bệnh nhân', doctor: 'Bác sĩ' };
async function rolePermsOf(role) {
  const mods = ROLE_MODULES[role]; if (!mods) return [];
  const [rows] = await db.query('SELECT quyen FROM quyen_bi_tat WHERE vai_tro=?', [role]);
  const off = rows.map((r) => r.quyen);
  return mods.map((m) => m.code).filter((c) => !off.includes(c));
}
async function permsOf(userId) {
  const [[u]] = await db.query('SELECT la_toi_cao FROM nguoi_dung WHERE id=?', [userId]);
  if (!u) return [];
  if (u.la_toi_cao) return ALL.slice();
  const [rows] = await db.query('SELECT quyen FROM quyen_quan_tri WHERE nguoi_dung_id=?', [userId]);
  return rows.map((r) => r.quyen).filter((p) => ALL.includes(p));
}
module.exports = { MODULES, ALL, permsOf, ROLE_MODULES, ROLE_LABELS, rolePermsOf };
