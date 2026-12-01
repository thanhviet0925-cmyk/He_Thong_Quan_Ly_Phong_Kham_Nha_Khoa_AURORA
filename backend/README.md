# backend — máy chủ Nha Khoa AURORA (Node.js + Express + PostgreSQL)

Xem **HUONG-DAN.md** ở thư mục cha (cài đặt, tạo database trong pgAdmin, `.env`, chạy, lỗi thường gặp).
Tóm tắt: đặt thư mục này cạnh `frontend`, tạo database `nhakhoaAURORA` trong pgAdmin, chạy `schema.sql`, `copy .env.example .env` rồi sửa `DB_PASSWORD`, `JWT_SECRET`, sau đó `npm install` > `npm test` > `node seed.js` > `npm start` > mở http://localhost:3000.

Các file: db.js (kết nối PostgreSQL), schema.sql (16 bảng tiếng Việt), seed.js + seed-data.js (dữ liệu mẫu), server.js,
routes/ (auth, appointments, schedule, chat, snapshot, account, catalog, roles), lib/ (bot, slots, schedule, perms), middleware/auth.js (đăng nhập + quyền),
test/ (logic, translate, api).
