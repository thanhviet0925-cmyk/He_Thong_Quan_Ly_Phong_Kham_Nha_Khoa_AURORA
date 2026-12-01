-- PostgreSQL. Chạy trong pgAdmin: chuột phải database "nhakhoa" > Query Tool > dán toàn bộ file này > bấm Execute (F5).
-- (Database "nhakhoa" tạo trước bằng pgAdmin, xem hướng dẫn.) Chạy lại từ đầu: các lệnh DROP bên dưới xóa bảng cũ.

DROP TABLE IF EXISTS benh_nhan, quyen_bi_tat, quyen_quan_tri, phong_kham, diem_noi_bat, thong_bao_da_doc, tin_nhan, hoi_thoai, lich_hen, don_nghi, ca_theo_tuan, ca_mac_dinh, bac_si_dich_vu, bac_si, dich_vu, nguoi_dung CASCADE;

-- Thông tin phòng khám (1 dòng). Sửa ở đây là web đổi theo: tên, khẩu hiệu, địa chỉ, hotline, email, giờ làm việc (mỗi dòng 1 ý).
CREATE TABLE phong_kham (
  id      SMALLINT PRIMARY KEY CHECK (id = 1),
  ten    VARCHAR(100) NOT NULL,
  khau_hieu  VARCHAR(200) NOT NULL,
  dia_chi VARCHAR(200) NOT NULL,
  so_dien_thoai   VARCHAR(60)  NOT NULL,
  email   VARCHAR(100) NOT NULL,
  gio_lam_viec   TEXT NOT NULL
);

-- Các ý "Vì sao chọn chúng tôi" ở trang chủ bệnh nhân
CREATE TABLE diem_noi_bat (
  id SERIAL PRIMARY KEY, thu_tu SMALLINT NOT NULL DEFAULT 0, tieu_de VARCHAR(80) NOT NULL, noi_dung VARCHAR(200) NOT NULL, bieu_tuong VARCHAR(20) NOT NULL DEFAULT 'heart'
);

CREATE TABLE nguoi_dung (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(120) NOT NULL UNIQUE,
  mat_khau_ma_hoa VARCHAR(100) NOT NULL,
  vai_tro          VARCHAR(10) NOT NULL CHECK (vai_tro IN ('patient','doctor','admin')),
  ho_ten     VARCHAR(100) NOT NULL,
  so_dien_thoai         VARCHAR(20),
  bi_khoa        SMALLINT NOT NULL DEFAULT 0,
  la_toi_cao      SMALLINT NOT NULL DEFAULT 0,        -- 1 = quản trị tối cao (luôn có mọi quyền)
  ngay_tao    TIMESTAMP NOT NULL DEFAULT NOW()
);

-- BỆNH NHÂN: hồ sơ của người đi khám, TÁCH KHỎI tài khoản đăng nhập (nguoi_dung).
--  - Bệnh nhân tự đăng ký: có tài khoản, nguoi_dung_id trỏ về tài khoản đó.
--  - Khách gọi điện nhờ admin đặt lịch: có hồ sơ nhưng nguoi_dung_id = NULL (chưa có tài khoản).
-- Lịch hẹn, chat đều gắn vào bệnh nhân (benh_nhan.id), nên lịch sử khám của một người luôn liền mạch.
CREATE TABLE benh_nhan (
  id            SERIAL PRIMARY KEY,
  ma            VARCHAR(10) UNIQUE,                 -- BN0001 (do hệ thống tạo)
  nguoi_dung_id INT UNIQUE REFERENCES nguoi_dung(id) ON DELETE SET NULL,
  ho_ten        VARCHAR(100) NOT NULL,
  so_dien_thoai VARCHAR(20),
  gioi_tinh VARCHAR(10), ngay_sinh DATE, dia_chi VARCHAR(200), nhom_mau VARCHAR(5), di_ung VARCHAR(200),   -- di_ung: dị ứng / tiền sử bệnh
  ngay_tao      TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_benh_nhan_sdt ON benh_nhan (so_dien_thoai);

-- PHÂN QUYỀN: quản trị viên thường chỉ được dùng các chức năng có dòng ở đây (quyen: appointments, patients, doctors, schedules, services, payments, chat, reports, accounts, roles)
CREATE TABLE quyen_quan_tri (
  nguoi_dung_id INT NOT NULL REFERENCES nguoi_dung(id) ON DELETE CASCADE,
  quyen    VARCHAR(30) NOT NULL,
  PRIMARY KEY (nguoi_dung_id, quyen)
);

-- PHÂN QUYỀN theo vai trò (bệnh nhân / bác sĩ): mỗi dòng = một chức năng đang bị TẮT cho cả nhóm đó. Bảng trống = mọi chức năng đều bật.
CREATE TABLE quyen_bi_tat (
  vai_tro VARCHAR(10) NOT NULL,                  -- patient | doctor
  quyen   VARCHAR(30) NOT NULL,                  -- dat_lich, doi_huy_lich, xem_ho_so, chat | lich_kham, ghi_ho_so, lich_lam_viec
  PRIMARY KEY (vai_tro, quyen)
);

CREATE TABLE dich_vu (
  ma          VARCHAR(8) PRIMARY KEY,            -- DV01...
  ten          VARCHAR(150) NOT NULL,
  chuyen_khoa     VARCHAR(50) NOT NULL,
  thoi_luong_phut  SMALLINT NOT NULL,                 -- độ dài 1 lượt hẹn (phút), dùng để chia khung giờ
  thoi_luong_chu VARCHAR(30) NOT NULL,              -- "30 - 45 phút" hiển thị
  gia_chu    VARCHAR(80) NOT NULL,              -- "150.000 - 250.000đ"
  gia_tu    INT NOT NULL DEFAULT 0,            -- giá thấp nhất, gợi ý chi phí khi hoàn thành khám
  mo_ta   TEXT,
  loi_ich       TEXT, quy_trinh TEXT, cham_soc_sau TEXT, phu_hop TEXT,
  hoat_dong        SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE bac_si (
  id       VARCHAR(8) PRIMARY KEY,                 -- BS01...
  nguoi_dung_id  INT UNIQUE REFERENCES nguoi_dung(id),
  ten     VARCHAR(100) NOT NULL,                  -- "BS. Nguyễn Hà An"
  chuyen_mon    VARCHAR(100) NOT NULL,
  anh    VARCHAR(100),
  gioi_tinh   VARCHAR(10), tuoi SMALLINT, nam_kinh_nghiem SMALLINT,
  gioi_thieu    TEXT,
  gioi_thieu_ngan VARCHAR(300),                        -- giới thiệu ngắn, bác sĩ tự sửa ở trang Thông tin cá nhân
  hoat_dong   SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE bac_si_dich_vu (
  bac_si_id    VARCHAR(8) NOT NULL REFERENCES bac_si(id),
  dich_vu_ma VARCHAR(8) NOT NULL REFERENCES dich_vu(ma),
  PRIMARY KEY (bac_si_id, dich_vu_ma)
);

-- Ca mặc định lặp lại hằng tuần. weekday: 1=Thứ 2 ... 6=Thứ 7. session: m=sáng 07:00-11:30, a=chiều 13:00-17:30
CREATE TABLE ca_mac_dinh (
  bac_si_id VARCHAR(8) NOT NULL REFERENCES bac_si(id), thu SMALLINT NOT NULL, buoi VARCHAR(1) NOT NULL CHECK (buoi IN ('m','a')),
  PRIMARY KEY (bac_si_id, thu, buoi)
);

-- Lịch riêng của từng tuần (week_start = ngày Thứ 2). Tuần nào có dòng ở đây thì dùng thay cho ca mặc định.
CREATE TABLE ca_theo_tuan (
  bac_si_id VARCHAR(8) NOT NULL REFERENCES bac_si(id), tuan_bat_dau DATE NOT NULL, thu SMALLINT NOT NULL,
  buoi VARCHAR(1) NOT NULL CHECK (buoi IN ('m','a')), lam_viec SMALLINT NOT NULL,
  PRIMARY KEY (bac_si_id, tuan_bat_dau, thu, buoi)
);

CREATE TABLE don_nghi (
  id         SERIAL PRIMARY KEY,
  bac_si_id  VARCHAR(8) NOT NULL REFERENCES bac_si(id),
  ngay_nghi DATE NOT NULL,
  ca      VARCHAR(3) NOT NULL DEFAULT 'all' CHECK (ca IN ('all','m','a')),
  loai       VARCHAR(20) NOT NULL CHECK (loai IN ('Nghỉ phép','Nghỉ đột xuất')),
  ly_do     VARCHAR(255) NOT NULL,
  trang_thai     VARCHAR(10) NOT NULL DEFAULT 'Chờ duyệt' CHECK (trang_thai IN ('Chờ duyệt','Đã duyệt','Từ chối')),
  ghi_chu_admin VARCHAR(255),
  ngay_tao TIMESTAMP NOT NULL DEFAULT NOW(),
  ngay_duyet TIMESTAMP
);
CREATE INDEX idx_don_nghi_bac_si ON don_nghi (bac_si_id, ngay_nghi);

CREATE TABLE lich_hen (
  id            SERIAL PRIMARY KEY,
  ma          VARCHAR(12) UNIQUE,                -- LH-1001
  benh_nhan_id    INT NOT NULL REFERENCES benh_nhan(id),   -- khách đặt qua điện thoại cũng có hồ sơ bệnh nhân (chưa có tài khoản)
  ten_benh_nhan  VARCHAR(100) NOT NULL,
  so_dien_thoai         VARCHAR(20),
  bac_si_id     VARCHAR(8) NOT NULL REFERENCES bac_si(id),
  dich_vu_ma  VARCHAR(8) NOT NULL REFERENCES dich_vu(ma),
  ngay_hen     DATE NOT NULL,
  phut_bat_dau     SMALLINT NOT NULL,                 -- phút trong ngày: 07:00 = 420
  phut_ket_thuc       SMALLINT NOT NULL,
  trang_thai        VARCHAR(15) NOT NULL DEFAULT 'Đã xác nhận' CHECK (trang_thai IN ('Đã xác nhận','Chờ duyệt hủy','Hoàn thành','Đã hủy')),
  nguon        VARCHAR(10) NOT NULL DEFAULT 'online' CHECK (nguon IN ('online','phone')),
  ghi_chu          VARCHAR(255),
  ly_do_huy VARCHAR(255), nguoi_huy VARCHAR(10) CHECK (nguoi_huy IN ('patient','admin')), tu_choi_huy SMALLINT NOT NULL DEFAULT 0,
  so_lan_doi   SMALLINT NOT NULL DEFAULT 0,
  doi_tu_ngay DATE, doi_tu_phut SMALLINT, nguoi_doi VARCHAR(10) CHECK (nguoi_doi IN ('patient','admin')), ly_do_doi VARCHAR(255), thoi_diem_doi TIMESTAMP,
  bat_dau_kham_luc    TIMESTAMP,                         -- bác sĩ bấm "Lượt khám"
  chan_doan     VARCHAR(255), dieu_tri VARCHAR(255), dan_do VARCHAR(500), tai_kham VARCHAR(100),
  phi_kham           INT, da_thanh_toan SMALLINT NOT NULL DEFAULT 0, hinh_thuc_tt VARCHAR(15) CHECK (hinh_thuc_tt IN ('Tiền mặt','Chuyển khoản','Quẹt thẻ')), thanh_toan_luc TIMESTAMP,
  ngay_tao    TIMESTAMP NOT NULL DEFAULT NOW(),
  ngay_cap_nhat    TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_lich_hen_bac_si_ngay ON lich_hen (bac_si_id, ngay_hen);
CREATE INDEX idx_lich_hen_benh_nhan ON lich_hen (benh_nhan_id);

CREATE TABLE hoi_thoai (
  benh_nhan_id   INT PRIMARY KEY REFERENCES benh_nhan(id),
  chuyen_nhan_vien      SMALLINT NOT NULL DEFAULT 0,        -- 1 = đã chuyển cho nhân viên
  admin_chua_doc SMALLINT NOT NULL DEFAULT 0,        -- 1 = nhân viên chưa trả lời / chưa xem
  ngay_cap_nhat   TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE tin_nhan (
  id         SERIAL PRIMARY KEY,
  benh_nhan_id INT NOT NULL REFERENCES benh_nhan(id),
  nguoi_gui     VARCHAR(10) NOT NULL CHECK (nguoi_gui IN ('patient','bot','staff')),
  noi_dung       TEXT NOT NULL,
  ngay_tao TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_tin_nhan_benh_nhan ON tin_nhan (benh_nhan_id, id);

-- Thông báo được TẠO TỪ dữ liệu (lịch hẹn, đơn nghỉ, chat); bảng này chỉ nhớ thông báo nào đã đọc.
CREATE TABLE thong_bao_da_doc (
  nguoi_dung_id INT NOT NULL REFERENCES nguoi_dung(id), ma_thong_bao VARCHAR(60) NOT NULL,
  PRIMARY KEY (nguoi_dung_id, ma_thong_bao)
);

-- Tự cập nhật updated_at khi sửa dòng (MySQL có sẵn ON UPDATE, PostgreSQL cần trigger)
CREATE OR REPLACE FUNCTION cap_nhat_ngay_cap_nhat() RETURNS trigger AS $$
BEGIN NEW.ngay_cap_nhat = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_lich_hen_cap_nhat BEFORE UPDATE ON lich_hen FOR EACH ROW EXECUTE FUNCTION cap_nhat_ngay_cap_nhat();
CREATE TRIGGER trg_hoi_thoai_cap_nhat BEFORE UPDATE ON hoi_thoai FOR EACH ROW EXECUTE FUNCTION cap_nhat_ngay_cap_nhat();
