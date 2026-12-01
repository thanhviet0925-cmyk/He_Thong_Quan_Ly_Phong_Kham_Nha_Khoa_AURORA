/* DỮ LIỆU MẪU để nạp vào database lần đầu (node seed.js). Sau khi nạp, web đọc dữ liệu từ PostgreSQL, không đọc file này.
   Muốn đổi tên phòng khám, bác sĩ, dịch vụ, giá: sửa trong database (pgAdmin) hoặc sửa file này rồi chạy lại schema.sql + seed.js. */
module.exports = {
  "clinic": {
    "name": "Nha Khoa AURORA",
    "slogan": "Nụ cười khỏe đẹp, cuộc sống tốt hơn",
    "address": "459 Tôn Đức Thắng, Hòa Khánh, Đà Nẵng",
    "phone": "1900 8668 - 0905 123 456",
    "email": "aurora@gmail.com",
    "hours": [
      "Thứ 2 - Thứ 7",
      "Sáng 07:00 - 11:30",
      "Chiều 13:00 - 17:30"
    ]
  },
  "highlights": [
    {
      "title": "Đặt lịch dễ dàng",
      "text": "Chọn dịch vụ, bác sĩ, ngày và giờ khám chỉ vài bước.",
      "icon": "cal"
    },
    {
      "title": "Đội ngũ chuyên môn",
      "text": "16 bác sĩ nhiều chuyên khoa, tư vấn tận tâm.",
      "icon": "users"
    },
    {
      "title": "Theo dõi lịch hẹn",
      "text": "Xem trạng thái, gửi yêu cầu hủy lịch bất cứ lúc nào.",
      "icon": "clock"
    },
    {
      "title": "Hỗ trợ nhanh",
      "text": "Chat Box giải đáp dịch vụ, giá và hướng dẫn đặt lịch.",
      "icon": "shield"
    }
  ],
  "services": [
    {
      "code": "DV01",
      "name": "Khám tổng quát, Chụp phim & Tư vấn",
      "spec": "Tổng quát",
      "min": 45,
      "dur": "45 phút",
      "price": "150.000 - 250.000đ",
      "desc": "Bác sĩ tiến hành kiểm tra tổng thể sức khỏe răng miệng, chụp phim X-quang toàn hàm để phát hiện sớm các vấn đề ẩn bên trong và tư vấn phác đồ điều trị phù hợp nhất.",
      "benefit": "Phát hiện sớm sâu răng, viêm nướu và các vấn đề tiềm ẩn. Là buổi khám đầu tiên khuyến nghị cho mọi bệnh nhân.",
      "steps": "Hỏi tiền sử, khám lâm sàng, chụp phim nếu cần, bác sĩ giải thích tình trạng và đề xuất hướng điều trị.",
      "care": "Khám định kỳ 6 tháng một lần. Mang theo đơn thuốc hoặc phim cũ nếu có.",
      "suit": "Người chưa từng khám, đau nhức răng, hoặc cần kiểm tra định kỳ."
    },
    {
      "code": "DV02",
      "name": "Cạo vôi răng & Đánh bóng siêu âm",
      "spec": "Tổng quát",
      "min": 45,
      "dur": "30 - 45 phút",
      "price": "200.000 - 400.000đ",
      "desc": "Sử dụng sóng siêu âm hiện đại để làm sạch triệt để mảng bám và cao răng lâu ngày một cách nhẹ nhàng, không ê buốt, giúp răng sáng bóng và ngăn ngừa hôi miệng, viêm nướu.",
      "benefit": "Giúp nướu khỏe, hơi thở thơm và răng sáng hơn. Nên thực hiện 6 tháng một lần.",
      "steps": "Kiểm tra, làm sạch bằng đầu siêu âm, loại bỏ mảng bám kẽ răng, đánh bóng và hướng dẫn vệ sinh.",
      "care": "Có thể hơi ê buốt 1 đến 2 ngày. Tránh thức ăn nóng lạnh và đồ có màu đậm trong ngày đầu.",
      "suit": "Người có vôi răng, chảy máu nướu hoặc hôi miệng."
    },
    {
      "code": "DV03",
      "name": "Trám răng thẩm mỹ Composite",
      "spec": "Phục hồi",
      "min": 40,
      "dur": "30 - 40 phút",
      "price": "350.000 - 600.000đ / răng",
      "desc": "Khôi phục lại hình dáng ban đầu cho chiếc răng bị sâu, sứt mẻ hoặc mòn bằng vật liệu Composite có màu sắc giống hệt răng thật, đảm bảo ăn nhai chắc chắn và thẩm mỹ cao.",
      "benefit": "Phục hồi răng sâu, mẻ hoặc mòn cổ răng mà vẫn giữ được thẩm mỹ.",
      "steps": "Làm sạch ổ sâu, chọn màu vật liệu, trám từng lớp, chiếu đèn đông cứng và chỉnh khớp cắn.",
      "care": "Tránh nhai đồ cứng trong 24 giờ đầu. Tái khám nếu thấy ê buốt kéo dài.",
      "suit": "Răng sâu nhỏ đến vừa, răng mẻ hoặc có kẽ thưa nhỏ."
    },
    {
      "code": "DV04",
      "name": "Điều trị tủy răng (Nội nha)",
      "spec": "Nội nha",
      "min": 60,
      "dur": "45 - 60 phút",
      "price": "1.000.000 - 2.500.000đ / răng",
      "desc": "Làm sạch hoàn toàn phần tủy bị viêm nhiễm bên trong để chấm dứt dứt điểm những cơn đau nhức dữ dội, sau đó trám bít an toàn để cứu lấy răng thật, tránh việc phải nhổ bỏ.",
      "benefit": "Giảm đau, ngăn nhiễm trùng lan rộng và tránh phải nhổ răng.",
      "steps": "Gây tê, mở buồng tủy, làm sạch và tạo hình ống tủy, trám bít, sau đó phục hồi thân răng.",
      "care": "Có thể ê nhẹ vài ngày. Nên bọc sứ để bảo vệ răng sau điều trị, uống thuốc đúng chỉ định.",
      "suit": "Răng đau nhức dữ dội, sâu sát tủy, răng đổi màu."
    },
    {
      "code": "DV05",
      "name": "Nhổ răng sữa trẻ em",
      "spec": "Nha khoa trẻ em",
      "min": 30,
      "dur": "20 - 30 phút",
      "price": "100.000 - 200.000đ / răng",
      "desc": "Nhổ nhẹ nhàng các răng sữa đã lung lay hoặc cản trở quá trình mọc răng vĩnh viễn, với thao tác tâm lý thân thiện giúp bé hoàn toàn thoải mái, không lo sợ.",
      "benefit": "Giúp răng vĩnh viễn mọc đúng chỗ và tránh viêm nhiễm vùng răng sữa.",
      "steps": "Bôi tê hoặc gây tê nhẹ, nhổ răng, cầm máu và dặn dò phụ huynh.",
      "care": "Cho trẻ cắn gạc 30 phút, ăn đồ mềm nguội trong ngày, không súc miệng mạnh.",
      "suit": "Trẻ có răng sữa lung lay, răng sữa sâu nặng hoặc răng mọc lệch."
    },
    {
      "code": "DV06",
      "name": "Nhổ răng người lớn thông thường",
      "spec": "Tiểu phẫu",
      "min": 45,
      "dur": "30 - 45 phút",
      "price": "500.000 - 1.000.000đ / răng",
      "desc": "Giải pháp an toàn cho các trường hợp răng lung lay nhiều, răng bị sâu hỏng nặng không thể bảo tồn được nữa, được thực hiện nhanh chóng và vô trùng tuyệt đối.",
      "benefit": "Xử lý răng hư nặng không thể bảo tồn hoặc răng lung lay.",
      "steps": "Chụp phim kiểm tra, gây tê, nhổ răng, cầm máu và hướng dẫn chăm sóc vết thương.",
      "care": "Cắn gạc 30 phút, tránh khạc nhổ mạnh, ăn đồ mềm nguội và uống thuốc theo đơn.",
      "suit": "Răng sâu vỡ lớn, răng lung lay, răng thừa."
    },
    {
      "code": "DV07",
      "name": "Tiểu phẫu nhổ răng khôn (Lệch / Ngầm)",
      "spec": "Tiểu phẫu",
      "min": 60,
      "dur": "45 - 60 phút",
      "price": "1.500.000 - 4.000.000đ / răng",
      "desc": "Xử lý triệt để những chiếc răng khôn mọc lệch, mọc ngầm gây đau nhức, sưng nướu hoặc chèn ép làm xô lệch các răng bên cạnh bằng kỹ thuật chuyên sâu, không đau.",
      "benefit": "Tránh đau, sưng và ảnh hưởng đến răng bên cạnh do răng khôn mọc sai hướng.",
      "steps": "Chụp phim, gây tê, rạch nướu và lấy răng, khâu vết mổ, dặn dò chăm sóc.",
      "care": "Chườm lạnh ngoài má 24 giờ đầu, ăn đồ lỏng mềm, tái khám cắt chỉ sau khoảng 7 ngày.",
      "suit": "Răng khôn mọc lệch, ngầm, hay gây viêm nướu trùm."
    },
    {
      "code": "DV08",
      "name": "Tẩy trắng răng công nghệ Laser",
      "spec": "Thẩm mỹ",
      "min": 60,
      "dur": "60 phút",
      "price": "1.800.000 - 3.000.000đ / ca",
      "desc": "Giúp hàm răng xỉn màu, ố vàng bật tông trắng sáng rạng rỡ nhanh chóng nhờ sự kết hợp giữa thuốc tẩy trắng chất lượng cao và ánh sáng Laser an toàn.",
      "benefit": "Cải thiện màu răng ố vàng do trà, cà phê hoặc theo tuổi mà vẫn an toàn men răng.",
      "steps": "Cạo vôi, bảo vệ nướu, bôi gel, chiếu Laser theo chu kỳ và đánh giá màu răng.",
      "care": "Kiêng thức ăn đồ uống có màu đậm trong 48 giờ. Có thể ê nhẹ, sẽ giảm sau 1 đến 2 ngày.",
      "suit": "Răng ố vàng, muốn cải thiện nụ cười trước sự kiện."
    },
    {
      "code": "DV09",
      "name": "Bọc răng sứ thẩm mỹ (Ceramic)",
      "spec": "Phục hình",
      "min": 60,
      "dur": "2 buổi hẹn",
      "price": "2.500.000 - 7.500.000đ / răng",
      "desc": "Phủ một lớp mão sứ cao cấp bên ngoài các răng bị sứt mẻ lớn, nhiễm màu nặng hoặc răng sau khi chữa tủy để bảo vệ mô răng gốc và tái tạo nụ cười hoàn hảo.",
      "benefit": "Răng vỡ lớn, đổi màu, thưa hoặc sau điều trị tủy cần bảo vệ.",
      "steps": "Tư vấn, mài răng, lấy dấu, gắn răng tạm, thử và gắn răng sứ chính thức.",
      "care": "Vệ sinh kỹ, dùng chỉ nha khoa, tái khám 6 tháng một lần.",
      "suit": "Răng vỡ, sậm màu, hô nhẹ hoặc cần thẩm mỹ nụ cười."
    },
    {
      "code": "DV10",
      "name": "Cấy ghép trụ Implant đơn lẻ",
      "spec": "Phẫu thuật Implant",
      "min": 60,
      "dur": "3 - 6 tháng",
      "price": "15.000.000 - 35.000.000đ / trụ",
      "desc": "Phương pháp phục hình răng đã mất tối ưu nhất hiện nay bằng cách cấy một trụ chân răng nhân tạo Titanium vào xương hàm, mang lại cảm giác chắc khỏe và ăn nhai như răng thật.",
      "benefit": "Phục hồi răng mất mà không cần mài răng bên cạnh, ăn nhai như răng thật.",
      "steps": "Chụp phim 3D, gây tê, đặt trụ, chờ tích hợp xương, gắn mão sứ.",
      "care": "Giữ vệ sinh vùng cấy, tái khám theo lịch hẹn, tránh hút thuốc.",
      "suit": "Người mất một răng và còn đủ xương hàm."
    },
    {
      "code": "DV11",
      "name": "Niềng răng mắc cài kim loại",
      "spec": "Chỉnh nha",
      "min": 45,
      "dur": "18 - 24 tháng",
      "price": "30.000.000 - 45.000.000đ / gói",
      "desc": "Sử dụng hệ thống mắc cài kim loại gắn chắc chắn lên răng để tạo lực siết ổn định, giúp nắn chỉnh các tình trạng răng hô, móm, thưa, khấp khểnh về đúng vị trí chuẩn.",
      "benefit": "Răng lệch, hô, móm, thưa. Chi phí hợp lý và hiệu quả ổn định.",
      "steps": "Khám, chụp phim, lập kế hoạch, gắn mắc cài và tái khám siết chun mỗi 4 đến 6 tuần.",
      "care": "Vệ sinh kỹ quanh mắc cài, tránh đồ cứng dai và đeo hàm duy trì sau khi tháo.",
      "suit": "Người từ 12 tuổi trở lên có răng lệch lạc."
    },
    {
      "code": "DV12",
      "name": "Niềng răng trong suốt (Invisalign)",
      "spec": "Chỉnh nha",
      "min": 45,
      "dur": "18 - 24 tháng",
      "price": "60.000.000 - 110.000.000đ / gói",
      "desc": "Công nghệ chỉnh nha cao cấp sử dụng chuỗi khay nhựa trong suốt gắn như vô hình, giúp bạn thoải mái tháo lắp, ăn uống và tự tin giao tiếp trong suốt quá trình điều trị.",
      "benefit": "Người đi làm cần thẩm mỹ khi niềng, dễ vệ sinh răng miệng.",
      "steps": "Quét mô hình 3D, xem trước kết quả, nhận bộ khay và thay khay mỗi 1 đến 2 tuần.",
      "care": "Đeo khay 20 đến 22 giờ mỗi ngày, tháo khi ăn và vệ sinh khay hằng ngày.",
      "suit": "Răng lệch nhẹ đến vừa, muốn niềng kín đáo."
    }
  ],
  "doctors": [
    {
      "id": "BS01",
      "name": "BS. Hoàng Thị Kim Oanh",
      "major": "Trưởng khoa · Nha khoa Dự phòng",
      "photo": "bs_oanh.jpg",
      "gender": "Nữ",
      "age": 55,
      "years": 28,
      "intro": "BS. Hoàng Thị Kim Oanh hiện giữ vai trò Trưởng khoa Nha khoa Dự phòng tại Nha Khoa AURORA, mang theo bề dày 28 năm kinh nghiệm thực hành lâm sàng và từng là nguyên Phó Trưởng khoa Răng Hàm Mặt. Với sự thấu đáo và tận tâm, bác sĩ luôn chú trọng việc tầm soát sớm, hướng dẫn chăm sóc răng miệng khoa học để giúp bệnh nhân phòng ngừa bệnh tật từ gốc.",
      "svcCodes": [
        "DV01",
        "DV02"
      ],
      "shifts": [
        [
          1,
          "m"
        ],
        [
          1,
          "a"
        ],
        [
          3,
          "m"
        ],
        [
          5,
          "a"
        ]
      ]
    },
    {
      "id": "BS02",
      "name": "BS. Trần Thị Thùy Anh",
      "major": "Trưởng khoa · Phục hồi & Thẩm mỹ",
      "photo": "bs_anh.jpg",
      "gender": "Nữ",
      "age": 45,
      "years": 20,
      "intro": "BS. Trần Thị Thùy Anh là Trưởng khoa Phục hồi & Thẩm mỹ, sở hữu 20 năm kinh nghiệm trong lĩnh vực kiến tạo nụ cười hoàn mỹ. Bác sĩ nổi tiếng với đôi tay tỉ mỉ, mắt thẩm mỹ tinh tế, luôn kết hợp công nghệ hiện đại để mang lại vẻ đẹp tự nhiên, bền vững và sự tự tin tuyệt đối cho từng khách hàng.",
      "svcCodes": [
        "DV03",
        "DV08"
      ],
      "shifts": [
        [
          2,
          "m"
        ],
        [
          4,
          "a"
        ],
        [
          6,
          "m"
        ],
        [
          6,
          "a"
        ]
      ]
    },
    {
      "id": "BS03",
      "name": "BS. Nguyễn Gia Khánh",
      "major": "Trưởng khoa · Phẫu thuật Implant",
      "photo": "bs_khanh.jpg",
      "gender": "Nam",
      "age": 50,
      "years": 25,
      "intro": "BS. Nguyễn Gia Khánh đảm nhận vị trí Trưởng khoa Phẫu thuật Implant với 25 năm kinh nghiệm dày dặn trong ngành phẫu thuật miệng. Bác sĩ được đông đảo bệnh nhân tin tưởng nhờ bản lĩnh vững vàng trước các ca bệnh phức tạp, thao tác dứt khoát, chuẩn xác và luôn đặt sự an toàn lên hàng đầu.",
      "svcCodes": [
        "DV06",
        "DV07",
        "DV10"
      ],
      "shifts": [
        [
          1,
          "a"
        ],
        [
          2,
          "m"
        ],
        [
          2,
          "a"
        ],
        [
          4,
          "m"
        ]
      ]
    },
    {
      "id": "BS04",
      "name": "BS. Trần Gia Hưng",
      "major": "Trưởng khoa · Chỉnh nha",
      "photo": "bs_hung_tran.jpg",
      "gender": "Nam",
      "age": 45,
      "years": 18,
      "intro": "BS. Trần Gia Hưng là Trưởng khoa Chỉnh nha với 18 năm gắn bó và không ngừng cập nhật các xu hướng niềng răng tiên tiến trên thế giới. Phong cách làm việc của bác sĩ là sự kết hợp giữa tư duy logic của y khoa và sự ân cần, luôn đồng hành sát sao để mang lại khớp cắn chuẩn xác cho bệnh nhân.",
      "svcCodes": [
        "DV11",
        "DV12"
      ],
      "shifts": [
        [
          3,
          "m"
        ],
        [
          3,
          "a"
        ],
        [
          5,
          "m"
        ],
        [
          6,
          "a"
        ]
      ]
    },
    {
      "id": "BS05",
      "name": "BS. Nguyễn Hà An",
      "major": "Bác sĩ · Khám tổng quát",
      "photo": "bs_an.jpg",
      "gender": "Nữ",
      "age": 40,
      "years": 15,
      "intro": "BS. Nguyễn Hà An có 15 năm kinh nghiệm trong lĩnh vực khám tổng quát và chẩn đoán hình ảnh. Điểm mạnh của bác sĩ là sự nhẹ nhàng, phong cách trò chuyện cởi mở giúp giải tỏa mọi tâm lý lo lắng, đồng thời đưa ra những phân tích hình ảnh trực quan, dễ hiểu để bệnh nhân nắm rõ tình trạng của mình.",
      "svcCodes": [
        "DV01",
        "DV02"
      ],
      "shifts": [
        [
          1,
          "m"
        ],
        [
          1,
          "a"
        ],
        [
          2,
          "m"
        ],
        [
          2,
          "a"
        ],
        [
          3,
          "m"
        ],
        [
          3,
          "a"
        ],
        [
          4,
          "m"
        ],
        [
          4,
          "a"
        ],
        [
          5,
          "m"
        ],
        [
          5,
          "a"
        ],
        [
          6,
          "m"
        ],
        [
          6,
          "a"
        ]
      ]
    },
    {
      "id": "BS06",
      "name": "BS. Mai Thị Thùy Linh",
      "major": "Bác sĩ · Điều trị bảo tồn",
      "photo": "bs_linh.jpg",
      "gender": "Nữ",
      "age": 35,
      "years": 10,
      "intro": "BS. Mai Thị Thùy Linh với 10 năm kinh nghiệm chuyên sâu về điều trị bảo tồn và nội nha luôn theo đuổi châm ngôn \"giữ lại tối đa răng thật cho bệnh nhân\". Bác sĩ rất kỹ lưỡng trong từng thao tác nhỏ, giúp xử lý triệt để các cơn đau nhức mà vẫn bảo vệ toàn cấu trúc sinh học của răng.",
      "svcCodes": [
        "DV03",
        "DV04"
      ],
      "shifts": [
        [
          2,
          "a"
        ],
        [
          3,
          "m"
        ],
        [
          3,
          "a"
        ],
        [
          6,
          "m"
        ]
      ]
    },
    {
      "id": "BS07",
      "name": "BS. Võ Nhã Uyên",
      "major": "Bác sĩ · Nha khoa Thẩm mỹ",
      "photo": "bs_uyen.jpg",
      "gender": "Nữ",
      "age": 32,
      "years": 8,
      "intro": "BS. Võ Nhã Uyên có 8 năm kinh nghiệm thực chiến trong lĩnh vực nha khoa thẩm mỹ. Bác sĩ sở hữu gu thẩm mỹ trẻ trung, nhạy bén với các công nghệ làm trắng răng hiện đại, luôn lắng nghe kỹ mong muốn của khách hàng để tạo ra những nụ cười rạng rỡ và hài hòa nhất.",
      "svcCodes": [
        "DV08"
      ],
      "shifts": [
        [
          1,
          "m"
        ],
        [
          1,
          "a"
        ],
        [
          3,
          "m"
        ],
        [
          5,
          "a"
        ]
      ]
    },
    {
      "id": "BS08",
      "name": "BS. Nguyễn Hà My",
      "major": "Bác sĩ · Nha khoa Thẩm mỹ",
      "photo": "bs_my.jpg",
      "gender": "Nữ",
      "age": 31,
      "years": 7,
      "intro": "BS. Nguyễn Hà My mang đến nguồn năng lượng tươi trẻ cùng 7 năm kinh nghiệm thiết kế nụ cười chuyên nghiệp. Bác sĩ được đánh giá cao nhờ sự cẩn trọng trong từng khâu phục hình sứ và tẩy trắng, luôn tư vấn tận tâm để khách hàng hiểu rõ giá trị của từng giải pháp làm đẹp.",
      "svcCodes": [
        "DV08",
        "DV09"
      ],
      "shifts": [
        [
          2,
          "m"
        ],
        [
          4,
          "a"
        ],
        [
          6,
          "m"
        ],
        [
          6,
          "a"
        ]
      ]
    },
    {
      "id": "BS09",
      "name": "BS. Nguyễn Minh Quân",
      "major": "Bác sĩ · Nha khoa tổng quát",
      "photo": "bs_quan.jpg",
      "gender": "Nam",
      "age": 33,
      "years": 8,
      "intro": "BS. Nguyễn Minh Quân với 8 năm kinh nghiệm trong mảng nha khoa tổng quát và xử lý cấp cứu luôn ghi điểm bởi phong cách nhanh nhẹn, quyết đoán nhưng cực kỳ tâm lý. Bác sĩ xử lý các ca khám và nhổ răng thông thường rất gọn gàng, mang lại cảm giác an tâm tuyệt đối.",
      "svcCodes": [
        "DV01",
        "DV06"
      ],
      "shifts": [
        [
          1,
          "a"
        ],
        [
          2,
          "m"
        ],
        [
          2,
          "a"
        ],
        [
          4,
          "m"
        ]
      ]
    },
    {
      "id": "BS10",
      "name": "BS. Nguyễn Bảo Ngọc",
      "major": "Bác sĩ · Nha khoa trẻ em",
      "photo": "bs_ngoc.jpg",
      "gender": "Nữ",
      "age": 29,
      "years": 5,
      "intro": "BS. Nguyễn Bảo Ngọc là \"bác sĩ thân thiện\" của các bệnh nhân nhí với 5 năm kinh nghiệm chuyên sâu về tâm lý nha khoa trẻ em. Bác sĩ khéo léo biến buổi khám răng thành những trải nghiệm nhẹ nhàng, giúp các bé hoàn toàn xóa bỏ nỗi sợ hãi khi đến phòng khám.",
      "svcCodes": [
        "DV03",
        "DV05"
      ],
      "shifts": [
        [
          3,
          "m"
        ],
        [
          3,
          "a"
        ],
        [
          5,
          "m"
        ],
        [
          6,
          "a"
        ]
      ]
    },
    {
      "id": "BS11",
      "name": "BS. Nguyễn Ngọc Hà",
      "major": "Bác sĩ · Nội nha",
      "photo": "bs_ha.jpg",
      "gender": "Nữ",
      "age": 28,
      "years": 5,
      "intro": "BS. Nguyễn Ngọc Hà có 5 năm kinh nghiệm tập trung phát triển chuyên môn sâu về nội nha. Bác sĩ gây ấn tượng bởi sự điềm tĩnh, tỉ mỉ trong từng đường kim mũi chỉ hay thao tác làm sạch ống tủy, giúp bệnh nhân vượt qua nỗi sợ điều trị tủy một cách nhẹ nhàng.",
      "svcCodes": [
        "DV01",
        "DV04"
      ],
      "shifts": [
        [
          1,
          "m"
        ],
        [
          4,
          "a"
        ],
        [
          5,
          "m"
        ],
        [
          5,
          "a"
        ]
      ]
    },
    {
      "id": "BS12",
      "name": "BS. Nguyễn Khải Phong",
      "major": "Bác sĩ · Chỉnh nha",
      "photo": "bs_phong.jpg",
      "gender": "Nam",
      "age": 28,
      "years": 5,
      "intro": "BS. Nguyễn Khải Phong mang đến góc nhìn hiện đại và nhiệt huyết của tuổi trẻ với 5 năm kinh nghiệm chỉnh nha. Bác sĩ rất tích cực cập nhật các công nghệ niềng răng mới, kiên nhẫn giải thích từng giai đoạn dịch chuyển của răng để bệnh nhân luôn cảm thấy thoải mái.",
      "svcCodes": [
        "DV11",
        "DV12"
      ],
      "shifts": [
        [
          2,
          "a"
        ],
        [
          3,
          "m"
        ],
        [
          3,
          "a"
        ],
        [
          6,
          "m"
        ]
      ]
    },
    {
      "id": "BS13",
      "name": "BS. Bùi Quang Huy",
      "major": "Bác sĩ · Nội nha",
      "photo": "bs_huy.jpg",
      "gender": "Nam",
      "age": 28,
      "years": 5,
      "intro": "BS. Bùi Quang Huy có 5 năm kinh nghiệm chuyên xử lý các trường hợp ống tủy phức tạp. Dù tuổi đời còn trẻ nhưng bác sĩ sở hữu tay nghề vững chắc, khả năng xử lý tình huống linh hoạt và luôn đặt tiêu chí không đau lên hàng đầu trong mỗi ca điều trị.",
      "svcCodes": [
        "DV04"
      ],
      "shifts": [
        [
          1,
          "m"
        ],
        [
          1,
          "a"
        ],
        [
          3,
          "m"
        ],
        [
          5,
          "a"
        ]
      ]
    },
    {
      "id": "BS14",
      "name": "BS. Nguyễn Ngọc Tinh Tuyết",
      "major": "Bác sĩ · Thẩm mỹ răng",
      "photo": "bs_tuyet.jpg",
      "gender": "Nữ",
      "age": 27,
      "years": 5,
      "intro": "BS. Nguyễn Ngọc Tinh Tuyết sở hữu 5 năm kinh nghiệm trong lĩnh vực phục hình và thẩm mỹ răng miệng. Bác sĩ nổi bật với sự tỉ mỉ trong khâu chọn màu sứ, đo đạc tỉ lệ chuẩn xác để mỗi chiếc răng sau khi làm xong đều đạt độ thẩm mỹ tối ưu tự nhiên như thật.",
      "svcCodes": [
        "DV08",
        "DV09"
      ],
      "shifts": [
        [
          2,
          "m"
        ],
        [
          4,
          "a"
        ],
        [
          6,
          "m"
        ],
        [
          6,
          "a"
        ]
      ]
    },
    {
      "id": "BS15",
      "name": "BS. Trần Ngọc Ánh Nguyệt",
      "major": "Bác sĩ · Phục hồi & Thẩm mỹ",
      "photo": "bs_nguyet.jpg",
      "gender": "Nữ",
      "age": 27,
      "years": 5,
      "intro": "BS. Trần Ngọc Ánh Nguyệt có 5 năm kinh nghiệm thực hành lâm sàng về cạo vôi và trám răng thẩm mỹ. Bác sĩ được yêu mến bởi sự dịu dàng, thao tác tay nhẹ nhàng, ân cần chăm sóc từng chút một để bệnh nhân luôn có trải nghiệm thoải mái nhất trên ghế nha.",
      "svcCodes": [
        "DV02",
        "DV03",
        "DV08"
      ],
      "shifts": [
        [
          1,
          "a"
        ],
        [
          2,
          "m"
        ],
        [
          2,
          "a"
        ],
        [
          4,
          "m"
        ]
      ]
    },
    {
      "id": "BS16",
      "name": "BS. Lê Quang Hùng",
      "major": "Bác sĩ · Phẫu thuật Implant",
      "photo": "bs_hung.jpg",
      "gender": "Nam",
      "age": 27,
      "years": 5,
      "intro": "BS. Lê Quang Hùng có 5 năm kinh nghiệm hỗ trợ và thực hiện các ca phẫu thuật cấy ghép Implant. Bác sĩ gây ấn tượng bởi tác phong nghiêm túc, chuẩn xác trong môi trường vô trùng, luôn hỗ trợ đắc lực cùng các chuyên gia để mang lại kết quả điều trị hoàn hảo.",
      "svcCodes": [
        "DV10"
      ],
      "shifts": [
        [
          3,
          "m"
        ],
        [
          3,
          "a"
        ],
        [
          5,
          "m"
        ],
        [
          6,
          "a"
        ]
      ]
    }
  ]
};
