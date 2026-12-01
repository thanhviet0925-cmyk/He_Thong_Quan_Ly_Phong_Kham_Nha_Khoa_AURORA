# frontend — giao diện Nha Khoa AURORA (dữ liệu từ cơ sở dữ liệu)

Giao diện giống bản trước (28 trang: bệnh nhân, bác sĩ, quản trị) nhưng KHÔNG còn lưu dữ liệu trong trình duyệt.
Mọi dữ liệu đi qua máy chủ `backend` (Node.js + Express + PostgreSQL).

## Xem thử NGAY, chưa cần backend / cơ sở dữ liệu
Chỉ cần cài Node.js, mở terminal trong thư mục này:

```
node demo/server.js
```
rồi mở http://localhost:3100 (tài khoản `minhanh@gmail.com`, `bs.an@gmail.com`, `admin@gmail.com`, mật khẩu `123456`).
Đây là máy chủ GIẢ để xem giao diện: dữ liệu nằm trong bộ nhớ, tắt đi là mất. Mở file HTML trực tiếp (double-click) sẽ bị đẩy về
trang đăng nhập vì giao diện cần máy chủ để đăng nhập và lấy dữ liệu. Muốn dữ liệu thật thì dùng backend bên dưới.

## Chạy với backend thật
1. Dựng backend theo `backend/README.md` (đặt hai thư mục cạnh nhau).
2. `npm start` ở thư mục backend, mở http://localhost:3000 (backend phục vụ luôn thư mục này).
3. Đăng nhập thử (mật khẩu 123456): `minhanh@gmail.com` (bệnh nhân), `bs.an@gmail.com` (bác sĩ), `admin@gmail.com` (quản trị).

Mở giao diện bằng công cụ khác (Live Server...) thì sửa `assets/js/config.js`: `window.API_BASE = 'http://localhost:3000'`.

## Cách hoạt động
| File | Việc |
| --- | --- |
| `assets/js/config.js` | địa chỉ máy chủ API |
| `assets/js/api.js` | hàm gọi API (`API.call` bất đồng bộ, `API.sync` đồng bộ cho lớp tương thích) và xử lý hết phiên đăng nhập |
| `assets/js/store.js` | lớp tương thích: giữ nguyên tên `Store`, `Leave`, `Sched`, `Chat`, `Accounts`, `Notif`, `Patients`, `Catalog` mà các trang đang dùng. Khi tải trang gọi `GET /api/snapshot` (dữ liệu theo vai trò); mỗi thao tác ghi gọi đúng API rồi tải lại |
| `assets/js/data.js` | KHÔNG chứa dữ liệu. Chỉ có biểu tượng và hàm `applyCatalog()` đổ thông tin phòng khám (tên, địa chỉ, hotline, giờ làm), dịch vụ, bác sĩ, lịch làm việc, ý nổi bật từ database vào giao diện |
| `dang-nhap.html` | đăng nhập/đăng ký/quên mật khẩu gọi `/api/auth/*`, nhận token JWT lưu ở sessionStorage |

Bảo mật: token đi kèm mọi yêu cầu; máy chủ kiểm tra quyền và quy tắc nghiệp vụ (chống trùng giờ, hạn hủy 12 giờ, khóa tuần đã qua...).
Trình duyệt chỉ ẩn/hiện nút cho tiện, không phải lớp bảo vệ.

Ghi chú kỹ thuật: lớp tương thích dùng XMLHttpRequest đồng bộ để các trang cũ chạy nguyên vẹn (trình duyệt sẽ cảnh báo "deprecated" trong Console,
không ảnh hưởng hoạt động). Khi muốn nâng cấp từng trang, thay `Store.book(...)` bằng `await API.call('POST', '/appointments', {...})`.

## Dữ liệu nằm ở đâu? (không code cứng trong giao diện)
Tên "Nha Khoa AURORA", khẩu hiệu, địa chỉ, hotline, email, giờ làm việc, 4 ý "Vì sao chọn chúng tôi", 12 dịch vụ (mô tả, giá, thời lượng),
16 bác sĩ (giới thiệu, ảnh, dịch vụ đảm nhận, ca làm), lịch hẹn, hồ sơ bệnh nhân, báo cáo thống kê... đều đọc từ PostgreSQL qua `GET /api/snapshot`.
Muốn đổi, sửa trong database (pgAdmin), không sửa file giao diện. Ví dụ: `UPDATE phong_kham SET ten='Nha Khoa ABC' WHERE id=1;`
Bảng `phong_kham`, `diem_noi_bat`, `dich_vu`, `bac_si`, `bac_si_dich_vu`, `ca_mac_dinh` (xem `backend/schema.sql`).
Báo cáo thống kê được tính từ lịch hẹn thật (doanh thu = phí bác sĩ nhập khi hoàn thành và đã thu tiền).
Chế độ demo (`node demo/server.js`) dùng `demo/seed-data.js` làm "database giả".
