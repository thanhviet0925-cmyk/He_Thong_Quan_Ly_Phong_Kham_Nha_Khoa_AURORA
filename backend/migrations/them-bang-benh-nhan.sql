-- NÂNG CẤP: thêm bảng benh_nhan (hồ sơ bệnh nhân, mã BN0001...) cho database ĐÃ CÓ DỮ LIỆU (bản chưa có bảng benh_nhan).
-- KHÔNG xóa dữ liệu: chỉ thêm bảng mới, sao chép hồ sơ từ tài khoản bệnh nhân, rồi chuyển các liên kết (lịch hẹn, chat) sang hồ sơ mới.
-- Cách chạy: SAO LƯU database trước (pgAdmin > chuột phải database > Backup...), rồi Query Tool > mở file này > Execute (F5). CHỈ CHẠY 1 LẦN.
-- Có lỗi giữa chừng thì toàn bộ được hoàn tác (BEGIN ... COMMIT), database giữ nguyên như cũ.
BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='benh_nhan') THEN
    RAISE EXCEPTION 'Bảng benh_nhan đã có rồi, không cần chạy file này nữa.';
  END IF;
END $$;

-- (nếu chưa có) bảng phân quyền theo vai trò
CREATE TABLE IF NOT EXISTS quyen_bi_tat (vai_tro VARCHAR(10) NOT NULL, quyen VARCHAR(30) NOT NULL, PRIMARY KEY (vai_tro, quyen));

CREATE TABLE benh_nhan (
  id            SERIAL PRIMARY KEY,
  ma            VARCHAR(10) UNIQUE,
  nguoi_dung_id INT UNIQUE REFERENCES nguoi_dung(id) ON DELETE SET NULL,
  ho_ten        VARCHAR(100) NOT NULL,
  so_dien_thoai VARCHAR(20),
  gioi_tinh VARCHAR(10), ngay_sinh DATE, dia_chi VARCHAR(200), nhom_mau VARCHAR(5), di_ung VARCHAR(200),
  ngay_tao      TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_benh_nhan_sdt ON benh_nhan (so_dien_thoai);

-- 1) Mỗi tài khoản bệnh nhân -> một hồ sơ bệnh nhân (sao chép họ tên, điện thoại, giới tính, ngày sinh, địa chỉ, nhóm máu, dị ứng)
INSERT INTO benh_nhan (nguoi_dung_id, ho_ten, so_dien_thoai, gioi_tinh, ngay_sinh, dia_chi, nhom_mau, di_ung, ngay_tao)
SELECT u.id, u.ho_ten, u.so_dien_thoai, u.gioi_tinh, u.ngay_sinh, u.dia_chi, u.nhom_mau, u.di_ung, u.ngay_tao
FROM nguoi_dung u WHERE u.vai_tro = 'patient' ORDER BY u.id;

-- 2) Khách đặt qua điện thoại (lịch hẹn chưa gắn tài khoản): mỗi cặp (họ tên, số điện thoại) một hồ sơ, chưa có tài khoản
INSERT INTO benh_nhan (ho_ten, so_dien_thoai)
SELECT DISTINCT ON (ten_benh_nhan, so_dien_thoai) ten_benh_nhan, so_dien_thoai
FROM lich_hen WHERE benh_nhan_id IS NULL ORDER BY ten_benh_nhan, so_dien_thoai;

-- 3) Mã bệnh nhân BN0001, BN0002...
UPDATE benh_nhan SET ma = 'BN' || LPAD(id::text, 4, '0') WHERE ma IS NULL;

-- 4) Lịch hẹn: chuyển liên kết từ tài khoản sang hồ sơ bệnh nhân (đặt cột mới, điền giá trị, rồi thay cột cũ)
ALTER TABLE lich_hen ADD COLUMN benh_nhan_moi INT;
UPDATE lich_hen a SET benh_nhan_moi = b.id FROM benh_nhan b WHERE a.benh_nhan_id IS NOT NULL AND b.nguoi_dung_id = a.benh_nhan_id;
UPDATE lich_hen a SET benh_nhan_moi = b.id FROM benh_nhan b
  WHERE a.benh_nhan_id IS NULL AND b.nguoi_dung_id IS NULL AND b.ho_ten = a.ten_benh_nhan AND b.so_dien_thoai IS NOT DISTINCT FROM a.so_dien_thoai;
ALTER TABLE lich_hen DROP COLUMN benh_nhan_id;
ALTER TABLE lich_hen RENAME COLUMN benh_nhan_moi TO benh_nhan_id;
ALTER TABLE lich_hen ALTER COLUMN benh_nhan_id SET NOT NULL;
ALTER TABLE lich_hen ADD CONSTRAINT lich_hen_benh_nhan_id_fkey FOREIGN KEY (benh_nhan_id) REFERENCES benh_nhan(id);
CREATE INDEX idx_lich_hen_benh_nhan ON lich_hen (benh_nhan_id);

-- 5) Tin nhắn chat
ALTER TABLE tin_nhan ADD COLUMN benh_nhan_moi INT;
UPDATE tin_nhan t SET benh_nhan_moi = b.id FROM benh_nhan b WHERE b.nguoi_dung_id = t.benh_nhan_id;
ALTER TABLE tin_nhan DROP COLUMN benh_nhan_id;
ALTER TABLE tin_nhan RENAME COLUMN benh_nhan_moi TO benh_nhan_id;
ALTER TABLE tin_nhan ALTER COLUMN benh_nhan_id SET NOT NULL;
ALTER TABLE tin_nhan ADD CONSTRAINT tin_nhan_benh_nhan_id_fkey FOREIGN KEY (benh_nhan_id) REFERENCES benh_nhan(id);
CREATE INDEX idx_tin_nhan_benh_nhan ON tin_nhan (benh_nhan_id, id);

-- 6) Hội thoại chat (mỗi bệnh nhân một dòng)
ALTER TABLE hoi_thoai ADD COLUMN benh_nhan_moi INT;
UPDATE hoi_thoai h SET benh_nhan_moi = b.id FROM benh_nhan b WHERE b.nguoi_dung_id = h.benh_nhan_id;
ALTER TABLE hoi_thoai DROP COLUMN benh_nhan_id;
ALTER TABLE hoi_thoai RENAME COLUMN benh_nhan_moi TO benh_nhan_id;
ALTER TABLE hoi_thoai ALTER COLUMN benh_nhan_id SET NOT NULL;
ALTER TABLE hoi_thoai ADD PRIMARY KEY (benh_nhan_id);
ALTER TABLE hoi_thoai ADD CONSTRAINT hoi_thoai_benh_nhan_id_fkey FOREIGN KEY (benh_nhan_id) REFERENCES benh_nhan(id);

-- (Tùy chọn, làm sau khi đã chạy thử web ổn) các cột hồ sơ cũ trong nguoi_dung không còn được dùng; có thể xóa cho gọn:
-- ALTER TABLE nguoi_dung DROP COLUMN gioi_tinh, DROP COLUMN ngay_sinh, DROP COLUMN dia_chi, DROP COLUMN nhom_mau, DROP COLUMN di_ung;

COMMIT;
