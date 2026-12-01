/* Kiểm thử bộ chuyển câu SQL (MySQL-style ? -> PostgreSQL $1) — không cần database. Cần `npm install` trước vì db.js nạp thư viện pg. */
const assert = require('assert'), { translate } = require('../db');
let t = translate('SELECT a.code AS id, a.patient_id AS patientId FROM appointments a WHERE a.x IN (?) AND d >= DATE_SUB(?, INTERVAL 14 DAY)', [[1, 2], '2026-01-01']);
assert.strictEqual(t.text, 'SELECT a.code AS id, a.patient_id AS "patientId" FROM appointments a WHERE a.x = ANY($1) AND d >= ($2::date - 14)');
t = translate('INSERT INTO ca_theo_tuan (a,b) VALUES ?', [[[1, 2], [3, 4]]]);
assert.strictEqual(t.text, 'INSERT INTO ca_theo_tuan (a,b) VALUES ($1,$2),($3,$4)'); assert.deepStrictEqual(t.values, [1, 2, 3, 4]);
assert.ok(translate('INSERT IGNORE INTO thong_bao_da_doc (nguoi_dung_id, ma_thong_bao) VALUES (?,?)', [1, 'k']).text.endsWith('ON CONFLICT DO NOTHING'));
assert.ok(translate('INSERT INTO nguoi_dung (email) VALUES (?)', ['a']).text.endsWith('RETURNING id'));
assert.ok(translate('SELECT sender AS `from` FROM chat_messages').text.includes('AS "from"'));
console.log('Chuyển đổi SQL: đạt');
