const jwt = require('jsonwebtoken');
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);   // bắt lỗi async

/* auth()            : phải đăng nhập
   auth('admin')     : chỉ quản trị viên
   auth('patient','admin') : một trong các vai trò */
function auth(...roles) {
  return (req, res, next) => {
    const h = req.headers.authorization || '', token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Bạn chưa đăng nhập.' });
    try { req.user = jwt.verify(token, process.env.JWT_SECRET); } catch (e) { return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn.' }); }
    if (req.user.role === 'patient' && !req.user.patientId) return res.status(401).json({ error: 'Phiên đăng nhập đã cũ. Vui lòng đăng nhập lại.' });
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này.' });
    next();
  };
}
/* can('payments'): ĐÃ qua auth(); nếu người gọi là quản trị thì phải được cấp quyền đó (kiểm tra mới nhất trong database,
   nên vừa thu hồi quyền là có hiệu lực ngay). Bệnh nhân / bác sĩ đi qua (đã bị auth(...) lọc vai trò trước đó). */
function can(code) {
  return wrap(async (req, res, next) => {
    if (req.user.role !== 'admin') return next();
    const { permsOf, MODULES } = require('../lib/perms');
    if (!(await permsOf(req.user.id)).includes(code)) {
      const m = MODULES.find((x) => x.code === code);
      throw new HttpError(403, 'Tài khoản của bạn chưa được cấp quyền "' + (m ? m.label : code) + '".');
    }
    next();
  });
}
/* allow('dat_lich'): ĐÃ qua auth(); nếu người gọi là bệnh nhân / bác sĩ thì chức năng đó phải đang BẬT cho nhóm của họ
   (đọc mới nhất từ database, nên tắt là có hiệu lực ngay). Quản trị đi qua (quản trị dùng can()). */
function allow(code) {
  return wrap(async (req, res, next) => {
    if (req.user.role === 'admin') return next();
    const { rolePermsOf, ROLE_MODULES, ROLE_LABELS } = require('../lib/perms');
    if (!(await rolePermsOf(req.user.role)).includes(code)) {
      const m = (ROLE_MODULES[req.user.role] || []).find((x) => x.code === code);
      throw new HttpError(403, 'Chức năng "' + (m ? m.label : code) + '" hiện đang tắt cho nhóm ' + (ROLE_LABELS[req.user.role] || '').toLowerCase() + '. Vui lòng liên hệ phòng khám.');
    }
    next();
  });
}
module.exports = { auth, can, allow, wrap, HttpError };
