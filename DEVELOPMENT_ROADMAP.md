# Lộ trình

Cập nhật 2026-12-26.

## Đã xong và đã kiểm thử tự động

| Giai đoạn | Kết quả |
| --- | --- |
| Tài sản | 5 Anh Hùng, 16 Pet, 9 loại quái, 6 ô trang bị, công trình, 136 icon |
| Lõi | Tài khoản, sổ cái, cấu hình có phiên bản, 80 lệnh người chơi |
| Chơi một mình | Tháp 100 tầng, trang bị, Pet, nông trại, nhiệm vụ, điểm danh, sự kiện |
| Chơi nhiều người | Quảng Trường, săn tinh thể, chat, bạn bè, bang, chợ, đấu xếp hạng, đấu trực tiếp |
| Tiền | Lệnh nạp, lệnh rút xử lý thủ công, chống rút hai lần |
| Bản đồ rộng | Diện tích gấp 5, góc nhìn gấp đôi, đi lại ở mọi đảo, gợi ý việc khi lại gần, ao cá |
| Góc nhìn và giao lưu | Xoay 360 độ, nhìn xa hơn 3,3 lần, chat thế giới và riêng, thăm nhà, giáp mới cho 5 Anh Hùng |
| Website | Mã gắn vào trang web, gói Docker chạy với PostgreSQL |
| Quản trị | 10 trang, 4 vai trò, nhật ký chỉ ghi thêm |

## Chưa kiểm chứng

- Điện thoại Android thật, iPhone và Pi Browser. Mới đo bằng Chrome trên máy tính có hãm CPU.
- Tải lớn. Mới thử 26 người trong một phòng.
- Cân bằng với người chơi thật. Mới có mô phỏng bằng AI.

## Việc tiếp theo

1. Chơi thử trên 2 tới 3 máy Android tầm thấp và tầm trung, chỉnh mức đồ họa mặc định.
2. Chơi thử kín với một nhóm nhỏ, chỉnh cân bằng ở trang Cấu hình.
3. Thử tải vài trăm kết nối.
4. Sao lưu database định kỳ và thử khôi phục trước khi có người dùng thật.
5. Thêm đăng nhập Pi khi có khóa API.

## Cần chủ dự án quyết

- Nơi đặt máy chủ, tên miền và chi phí.
- Khóa API Pi, và việc nạp rút có đúng điều khoản Pi Network cùng pháp luật nơi vận hành không.
- Có trao H cho bảng xếp hạng không.
- Hạn mức rút, phí chợ, giá Pet. Giá trị hiện tại nằm trong [BALANCE_CONFIG.md](BALANCE_CONFIG.md).
