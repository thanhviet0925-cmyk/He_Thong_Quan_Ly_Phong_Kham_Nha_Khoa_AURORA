const router = require('express').Router();
const db = require('../db');
const { auth, wrap, HttpError, can, allow } = require('../middleware/auth');
const { answer, needStaff } = require('../lib/bot');
const getClinic = async () => {      // đọc bảng phong_kham, đổi sang khóa tiếng Anh nội bộ cho bot (lib/bot.js)
  const r = (await db.query('SELECT * FROM phong_kham WHERE id=1'))[0][0];
  return r ? { name: r.ten, address: r.dia_chi, phone: r.so_dien_thoai, email: r.email, hours: r.gio_lam_viec } : { name: 'Phòng khám', address: '', phone: '', email: '', hours: '' };
};
const STAFF_MSG = 'Câu hỏi này mình chưa thể tự trả lời nên đã chuyển cho nhân viên. Nhân viên sẽ phản hồi ngay tại khung chat này trong giờ làm việc (07:00 - 17:30).';

const welcomeText = (c) => 'Xin chào! Mình là trợ lý ' + c.name + '. Mình trả lời nhanh về giờ làm việc, giá, dịch vụ, bác sĩ, cách đặt và hủy lịch. Câu hỏi khác mình sẽ chuyển cho nhân viên hỗ trợ.';
async function addMsg(patientId, sender, body, patch = {}) {
  await db.query('INSERT INTO hoi_thoai (benh_nhan_id) VALUES (?) ON DUPLICATE KEY UPDATE benh_nhan_id=benh_nhan_id', [patientId]);
  await db.query('INSERT INTO tin_nhan (benh_nhan_id, nguoi_gui, noi_dung) VALUES (?,?,?)', [patientId, sender, body]);
  if (patch.handoff !== undefined) await db.query('UPDATE hoi_thoai SET chuyen_nhan_vien=? WHERE benh_nhan_id=?', [patch.handoff, patientId]);
  if (patch.unreadAdmin !== undefined) await db.query('UPDATE hoi_thoai SET admin_chua_doc=? WHERE benh_nhan_id=?', [patch.unreadAdmin, patientId]);
}

/* Bệnh nhân gửi tin. MỖI câu hỏi được xét riêng:
   - Bot trả lời được (và không thuộc nhóm bắt buộc nhân viên) -> bot trả lời ngay, KỂ CẢ khi trước đó đã chuyển nhân viên / nhân viên đã trả lời.
     Nếu còn một câu đang chờ nhân viên thì vẫn giữ trạng thái chờ.
   - Bot không trả lời được -> chuyển nhân viên (chỉ gửi thông báo "đã chuyển" một lần khi chưa có câu nào đang chờ), admin thấy ở Chat Box. */
router.post('/chat/send', auth('patient'), allow('chat'), wrap(async (req, res) => {
  const text = String((req.body || {}).text || '').trim(); if (!text) throw new HttpError(400, 'Tin nhắn trống.');
  const pid = req.user.patientId;
  await addMsg(pid, 'patient', text);
  const [[c]] = await db.query('SELECT chuyen_nhan_vien, admin_chua_doc FROM hoi_thoai WHERE benh_nhan_id=?', [pid]);
  const waiting = !!c.admin_chua_doc;                    // đang có câu hỏi chờ nhân viên trả lời
  const [services] = await db.query('SELECT ma AS code, ten AS name, gia_chu AS price_text, thoi_luong_chu AS duration_text, mo_ta AS description FROM dich_vu WHERE hoat_dong=1');
  const [[n]] = await db.query('SELECT COUNT(*) AS n FROM bac_si WHERE hoat_dong=1');
  const [docRows] = await db.query('SELECT id, ten FROM bac_si WHERE hoat_dong=1');
  const [links] = await db.query('SELECT bac_si_id, dich_vu_ma FROM bac_si_dich_vu');
  const [shifts] = await db.query('SELECT bac_si_id, thu, buoi FROM ca_mac_dinh');
  const doctors = docRows.map((d) => ({ name: d.ten, svcCodes: links.filter((l) => l.bac_si_id === d.id).map((l) => l.dich_vu_ma), shifts: shifts.filter((x) => x.bac_si_id === d.id).map((x) => [x.thu, x.buoi]) }));
  const reply = needStaff(text) ? null : answer(text, { services, doctors, doctorCount: n.n, clinic: await getClinic(), cancelHours: Number(process.env.CANCEL_HOURS || 12) });
  if (reply) await addMsg(pid, 'bot', reply, waiting ? {} : { handoff: 0 });          // bot trả lời được: nếu không còn câu chờ thì quay lại chế độ tự động
  else if (waiting) await db.query('UPDATE hoi_thoai SET admin_chua_doc=1, chuyen_nhan_vien=1 WHERE benh_nhan_id=?', [pid]);   // đã báo chuyển rồi: im lặng, chỉ nhắc admin
  else await addMsg(pid, 'bot', STAFF_MSG, { handoff: 1, unreadAdmin: 1 });          // chuyển nhân viên, admin thấy ở Chat Box (số đỏ ở menu)
  res.json({ ok: true });
}));
router.get('/chat/mine', auth('patient'), allow('chat'), wrap(async (req, res) => {       // giao diện gọi 2 giây/lần (polling) để nhận trả lời của nhân viên
  const [msgs] = await db.query('SELECT id, nguoi_gui AS `from`, noi_dung AS text, ngay_tao AS t FROM tin_nhan WHERE benh_nhan_id=? AND id > ? ORDER BY id', [req.user.patientId, parseInt(req.query.after, 10) || 0]);
  const [[c]] = await db.query('SELECT chuyen_nhan_vien FROM hoi_thoai WHERE benh_nhan_id=?', [req.user.patientId]);
  res.json({ msgs, handoff: !!(c && c.chuyen_nhan_vien) });
}));

/* ---- Admin ---- */
router.get('/admin/chat', auth('admin'), can('chat'), wrap(async (req, res) => {
  const [r] = await db.query(`SELECT c.benh_nhan_id AS patientId, u.ho_ten AS name, c.chuyen_nhan_vien, c.admin_chua_doc AS unread,
      (SELECT noi_dung FROM tin_nhan m WHERE m.benh_nhan_id=c.benh_nhan_id ORDER BY id DESC LIMIT 1) AS lastText, c.ngay_cap_nhat AS t
    FROM hoi_thoai c JOIN benh_nhan u ON u.id=c.benh_nhan_id ORDER BY c.admin_chua_doc DESC, c.ngay_cap_nhat DESC`);
  res.json(r);                                           // số đỏ ở menu = số dòng có unread = 1
}));
router.get('/admin/chat/:patientId', auth('admin'), can('chat'), wrap(async (req, res) => {
  await db.query('UPDATE hoi_thoai SET admin_chua_doc=0 WHERE benh_nhan_id=?', [req.params.patientId]);
  const [msgs] = await db.query('SELECT id, nguoi_gui AS `from`, noi_dung AS text, ngay_tao AS t FROM tin_nhan WHERE benh_nhan_id=? ORDER BY id', [req.params.patientId]);
  res.json(msgs);
}));
router.post('/admin/chat/:patientId', auth('admin'), can('chat'), wrap(async (req, res) => {
  const text = String((req.body || {}).text || '').trim(); if (!text) throw new HttpError(400, 'Tin nhắn trống.');
  await addMsg(req.params.patientId, 'staff', text, { handoff: 1, unreadAdmin: 0 });
  res.json({ ok: true });
}));
/* Bệnh nhân xóa cuộc trò chuyện của mình (bắt đầu lại với trợ lý tự động) */
router.delete('/chat/mine', auth('patient'), allow('chat'), wrap(async (req, res) => {
  await db.query('DELETE FROM tin_nhan WHERE benh_nhan_id=?', [req.user.patientId]);
  await db.query('UPDATE hoi_thoai SET chuyen_nhan_vien=0, admin_chua_doc=0 WHERE benh_nhan_id=?', [req.user.patientId]);
  await addMsg(req.user.patientId, 'bot', welcomeText(await getClinic()));
  res.json({ ok: true });
}));
router.welcome = async (patientId) => addMsg(patientId, 'bot', welcomeText(await getClinic()));     // snapshot.js gọi khi bệnh nhân mở chat lần đầu
module.exports = router;
