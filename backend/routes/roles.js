/* PHÂN QUYỀN quản trị viên (chức năng riêng, cần quyền 'roles').
   GET /api/admin/permissions          -> danh sách chức năng + các quản trị viên và quyền của từng người
   PUT /api/admin/permissions/:email   -> { perms: ['chat','payments'] } ghi đè quyền của quản trị viên đó */
const router = require('express').Router();
const db = require('../db');
const { auth, can, wrap, HttpError } = require('../middleware/auth');
const { MODULES, ALL, permsOf, ROLE_MODULES, ROLE_LABELS, rolePermsOf } = require('../lib/perms');

router.get('/admin/permissions', auth('admin'), can('roles'), wrap(async (req, res) => {
  const [admins] = await db.query("SELECT id, email, ho_ten, bi_khoa, la_toi_cao FROM nguoi_dung WHERE vai_tro='admin' ORDER BY la_toi_cao DESC, ho_ten");
  const list = [];
  for (const a of admins) list.push({ email: a.email, name: a.ho_ten, locked: !!a.bi_khoa, isSuper: !!a.la_toi_cao, perms: await permsOf(a.id) });
  const roles = {};
  for (const r of Object.keys(ROLE_MODULES)) roles[r] = { label: ROLE_LABELS[r], modules: ROLE_MODULES[r], perms: await rolePermsOf(r) };
  res.json({ modules: MODULES, admins: list, roles });
}));

router.put('/admin/permissions/:email', auth('admin'), can('roles'), wrap(async (req, res) => {
  const [[u]] = await db.query("SELECT id, la_toi_cao FROM nguoi_dung WHERE email=? AND vai_tro='admin'", [req.params.email.toLowerCase()]);
  if (!u) throw new HttpError(404, 'Không tìm thấy quản trị viên này.');
  if (u.la_toi_cao) throw new HttpError(400, 'Quản trị tối cao luôn có đủ quyền, không thể thay đổi.');
  if (u.id === req.user.id) throw new HttpError(400, 'Không thể tự đổi quyền của chính mình.');
  const perms = [...new Set((req.body && req.body.perms) || [])];
  if (perms.some((p) => !ALL.includes(p))) throw new HttpError(400, 'Có quyền không hợp lệ.');
  await db.query('DELETE FROM quyen_quan_tri WHERE nguoi_dung_id=?', [u.id]);
  for (const p of perms) await db.query('INSERT INTO quyen_quan_tri (nguoi_dung_id, quyen) VALUES (?,?)', [u.id, p]);
  res.json({ ok: true, perms });
}));

/* PUT /api/admin/role-permissions/:role  { perms: [...] }  -> bật đúng các chức năng này cho cả nhóm bệnh nhân / bác sĩ (phần còn lại bị tắt) */
router.put('/admin/role-permissions/:role', auth('admin'), can('roles'), wrap(async (req, res) => {
  const mods = ROLE_MODULES[req.params.role];
  if (!mods) throw new HttpError(404, 'Không có nhóm này.');
  const on = [...new Set((req.body && req.body.perms) || [])];
  const codes = mods.map((m) => m.code);
  if (on.some((p) => !codes.includes(p))) throw new HttpError(400, 'Có quyền không hợp lệ.');
  await db.query('DELETE FROM quyen_bi_tat WHERE vai_tro=?', [req.params.role]);
  for (const c of codes.filter((c) => !on.includes(c))) await db.query('INSERT INTO quyen_bi_tat (vai_tro, quyen) VALUES (?,?)', [req.params.role, c]);
  res.json({ ok: true, perms: on });
}));
module.exports = router;
