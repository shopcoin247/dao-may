# Phong cách hình ảnh

Hoạt hình 3D dễ thương, sáng, khối gọn, ít chi tiết vụn. Mọi thứ phải nhận ra được khi chỉ cao 48 điểm ảnh.

## Bảng màu

| Vai trò | Màu |
| --- | --- |
| Mực tím, dùng cho chữ và viền | `#2B2140` |
| Giấy mây, nền bảng | `#FFFAF0` |
| Tím nhạt, ô phụ | `#F3ECFF` |
| Vàng nắng, nút chính | `#FFC02E`, đáy `#D98A0B` |
| Xanh bạc hà, việc tốt | `#3FCF8E` |
| Tím, nâng cấp | `#8F6BF5` |
| Đỏ, nguy hiểm | `#FF5F6B` |
| Trời | `#3E9BF0` tới `#9ADBFF` tới `#FFF1DC` |

| Hệ | Sáng | Đậm |
| --- | --- | --- |
| Kim | `#FFCF4A` | `#A8660C` |
| Mộc | `#5CD65F` | `#1C7A3C` |
| Thủy | `#4FB8FF` | `#1B4FA8` |
| Hỏa | `#FF6B45` | `#A31E2C` |
| Thổ | `#E0A046` | `#7A4A1C` |

Phẩm chất: Thường `#C9D6EE`, Tốt `#3FD07F`, Hiếm `#FFC02E`, Sử thi `#A45CFF`, Thần thoại `#FF4A55`. Cùng thứ tự với 5 tinh thể.

## Anh Hùng

- Cao khoảng 2,55 đơn vị. Vẫn dễ thương nhưng oai: đầu nhỏ lại, vai và ngực rộng, chân dài hơn, vũ khí to.
- Mỗi hệ một dáng riêng: Kim giáp vàng, mào đỏ, cánh mũ và khiên; Mộc gạc hươu, giáp lá, hai dao; Thủy vương miện băng, vai tinh thể, sách phép; Hỏa sừng rồng, cánh lửa, gậy; Thổ sừng bò, vai đá, rìu lớn. Phần giáp tự dựng trong `tools/hero-armor.ts`.
- Hào quang nguyên tố là vòng phép dưới chân và hạt bay lên, cùng màu hệ.
- Dùng chung bộ xương và bộ động tác, nên thêm Anh Hùng mới không tăng nhiều dung lượng.

## Pet

- Đầu to, mắt đen lớn có đốm sáng, má hồng, thân nhỏ. Cao khoảng một nửa Anh Hùng.
- Nhận ra loài bằng một đặc điểm lớn: tai, sừng, mào, đuôi, mai hoặc cánh.
- Pet gọi bằng tên con vật thuần Việt: Chuột, Trâu, Hổ, Mèo, Rồng, Rắn, Ngựa, Dê, Khỉ, Gà, Chó, Lợn. Không dùng tên Hán Việt (Tý, Sửu…) trong giao diện.
- Thần thú có thêm cánh, bờm hoặc mai phát sáng.

## Môi trường

- Đảo bay: mặt cỏ, viền đậm, đáy đá thuôn nhọn. Quanh đảo là biển mây và vài đảo xa.
- Mỗi khu một bầu trời: ngày, bình minh, tinh thể, lửa, đêm, rừng.
- Công trình dùng một bộ duy nhất, chỉ đổi màu mái.

## Chất liệu và ánh sáng

- Màu phẳng hoặc chuyển nhẹ. Không dùng ảnh chụp, không kim loại phản chiếu.
- Một đèn nắng ấm và một đèn bầu trời lạnh, để vùng tối ngả tím thay vì đen.
- Mức Cao có bóng đổ thật. Hai mức còn lại dùng bóng tròn mềm dưới chân.

## Hiệu ứng

Mỗi kỹ năng có hình khối riêng: vệt chém, đạn, vòng xung kích, cột sáng, bong bóng khiên. Tối đa khoảng một giây. Chí mạng chữ vàng to và rung nhẹ. Máy yếu giảm số hạt.

## Icon

- Chụp từ chính model 3D trong game, cùng góc nhìn và ánh sáng, viền mực tím. Tạo lại bằng `npm run icons`.
- Kỹ năng là huy hiệu tròn màu hệ với nét trắng. Tuyệt kỹ có viền vàng.
- Không dùng emoji.

## Giao diện

- Khung dọc. Nút hay dùng nằm ở nửa dưới, trong tầm ngón cái, cao ít nhất 44 điểm.
- Baloo 2 cho tiêu đề, nút và số. Nunito cho nội dung.
- Mỗi màn chỉ một nút vàng chính.
- Màn có nhân vật dành phần trên cho 3D, phần dưới cho bảng.
- Trạng thái trống luôn chỉ người chơi việc cần làm tiếp.
- Tôn trọng cài đặt giảm chuyển động của máy.
