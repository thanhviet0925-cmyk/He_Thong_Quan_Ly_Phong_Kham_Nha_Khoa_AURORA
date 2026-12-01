/* Kết nối PostgreSQL. Cung cấp giao diện giống mysql2 (db.query trả [rows]; INSERT/UPDATE trả [{insertId, affectedRows}];
   db.getConnection() cho transaction) để các route viết một lần, dùng dấu ? cho tham số. translate() đổi ? thành $1,$2...
   và vài khác biệt cú pháp giữa MySQL và PostgreSQL. */
require('dotenv').config();
const { Pool, types } = require('pg');
types.setTypeParser(1082, (v) => v);                       // DATE      -> 'YYYY-MM-DD' (không bị lệch múi giờ)
types.setTypeParser(1114, (v) => v.slice(0, 19));          // TIMESTAMP -> 'YYYY-MM-DD HH:MM:SS'
types.setTypeParser(20, (v) => parseInt(v, 10));           // BIGINT (kết quả COUNT) -> số

const pool = new Pool({
  host: (process.env.DB_HOST || 'localhost').trim(), port: Number(process.env.DB_PORT || 5432),
  user: (process.env.DB_USER || '').trim(), password: process.env.DB_PASSWORD, database: (process.env.DB_NAME || '').trim(),   // trim: tránh lỗi do dấu cách thừa
  max: 10, options: '-c timezone=Asia/Ho_Chi_Minh'
});

function translate(sql, params = []) {
  let s = sql.replace(/`/g, '"');
  s = s.replace(/\bAS\s+([A-Za-z_][A-Za-z0-9_]*)/g, (m, id) => (/[A-Z]/.test(id) ? 'AS "' + id + '"' : m));      // PostgreSQL hạ chữ thường tên không có ngoặc kép
  s = s.replace(/DATE_SUB\(\?,\s*INTERVAL\s+(\d+)\s+DAY\)/gi, '(?::date - $1)');
  s = s.replace(/\bIN\s*\(\?\)/gi, '= ANY(?)');
  let ignore = false;
  if (/^\s*INSERT\s+IGNORE\s+INTO/i.test(s)) { s = s.replace(/INSERT\s+IGNORE\s+INTO/i, 'INSERT INTO'); ignore = true; }
  if (/ON\s+DUPLICATE\s+KEY\s+UPDATE[^)]*$/i.test(s)) { s = s.replace(/\s*ON\s+DUPLICATE\s+KEY\s+UPDATE.*$/i, ''); ignore = true; }
  let out = '', n = 0, flat = [], pi = 0, inStr = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'") inStr = !inStr;
    if (c === '?' && !inStr) {
      const p = params[pi++];
      if (/VALUES\s*$/i.test(out) && Array.isArray(p) && Array.isArray(p[0])) {      // INSERT ... VALUES ?  (nhiều dòng)
        out += p.map((row) => '(' + row.map((v) => { flat.push(v); return '$' + (++n); }).join(',') + ')').join(',');
      } else { flat.push(p); out += '$' + (++n); }
    } else out += c;
  }
  if (ignore) out += ' ON CONFLICT DO NOTHING';
  if (/^\s*INSERT\s+INTO\s+(nguoi_dung|benh_nhan|lich_hen|don_nghi)\b/i.test(out) && !/RETURNING/i.test(out)) out += ' RETURNING id';
  return { text: out, values: flat };
}

async function run(client, sql, params) {
  const { text, values } = translate(sql, params);
  const r = await client.query(text, values);
  if (/^\s*(INSERT|UPDATE|DELETE)/i.test(text)) return [{ insertId: r.rows && r.rows[0] ? r.rows[0].id : 0, affectedRows: r.rowCount }];
  return [r.rows];
}

module.exports = {
  query: (sql, params) => run(pool, sql, params),
  async getConnection() {
    const c = await pool.connect();
    return { query: (sql, params) => run(c, sql, params), beginTransaction: () => c.query('BEGIN'), commit: () => c.query('COMMIT'), rollback: () => c.query('ROLLBACK'), release: () => c.release() };
  },
  translate
};
