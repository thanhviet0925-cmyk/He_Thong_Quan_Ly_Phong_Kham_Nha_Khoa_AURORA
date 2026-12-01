/* Chạy: npm test  (không cần database) */
const assert = require('assert');
const { buildSlots, fits, mondayOf, addDays } = require('../lib/slots');
const { answer, needStaff } = require('../lib/bot');

// 1. Dịch vụ 40 phút: khung xếp liền nhau, ca sáng 07:00-11:30 có 6 khung (07:00 ... 10:40-11:20), dư 10 phút
let s = buildSlots([[420, 690]], [], 40, null);
assert.deepStrictEqual(s.map((x) => [x.start, x.end]), [[420, 460], [460, 500], [500, 540], [540, 580], [580, 620], [620, 660]]);
assert.ok(s.every((x) => x.free));
// 2. Đã có lịch 08:20-09:00 (500-540): khung đó thành "kín", khung kế tiếp bắt đầu ngay sau khi lịch kết thúc
s = buildSlots([[420, 690]], [[500, 540]], 40, null);
assert.deepStrictEqual(s.filter((x) => !x.free).map((x) => [x.start, x.end]), [[500, 540]]);
assert.ok(s.find((x) => x.start === 540 && x.free));
// 3. Hôm nay, bây giờ 08:00: các khung bắt đầu trước đó không còn đặt được
s = buildSlots([[420, 690]], [], 40, 480);
assert.deepStrictEqual(s.filter((x) => !x.free).map((x) => x.start), [420, 460]);
// 4. fits
assert.ok(fits([[420, 690], [780, 1050]], 780, 825));
assert.ok(!fits([[420, 690]], 660, 705));
// 5. Ngày
assert.strictEqual(mondayOf('2026-11-07'), '2026-11-02');   // Thứ 7 -> Thứ 2 cùng tuần
assert.strictEqual(addDays('2026-11-30', 1), '2026-12-01');
// 6. Bot
const ctx = { services: [{ code: 'DV08', name: 'Tẩy trắng răng công nghệ Laser', price_text: '1.800.000 - 3.000.000đ', duration_text: '60 phút', description: 'Mô tả' }], doctorCount: 16, clinic: { name: 'Nha Khoa AURORA', hours: 'Sáng 07:00 - 11:30\nChiều 13:00 - 17:30', address: 'Đà Nẵng', phone: '1900', email: 'a@b.c' }, cancelHours: 12 };
assert.ok(/07:00 - 11:30/.test(answer('Phòng khám mở cửa mấy giờ?', ctx)));
assert.ok(/1\.800\.000/.test(answer('giá tẩy trắng laser bao nhiêu', ctx)));
assert.strictEqual(answer('hôm qua trời đẹp quá', ctx), null);          // không hiểu => null => chuyển nhân viên
assert.ok(needStaff('Cho mình hỏi kết quả khám') && needStaff('Răng mình đang đau') && needStaff('gặp nhân viên'));
assert.ok(!needStaff('Phòng khám ở đâu'));
console.log('Tất cả kiểm thử logic đều qua');
