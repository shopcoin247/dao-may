# Kiến trúc kỹ thuật

## Lựa chọn chính

| Phần | Dùng | Lý do |
| --- | --- | --- |
| Đồ họa 3D | Three.js | Lõi khoảng 170 KB sau nén, chạy WebGL2 có sẵn trên trình duyệt Android và iOS |
| Giao diện | Preact | Khoảng vài KB, đủ cho mọi màn hình |
| Máy chủ | Node, Fastify, WebSocket | Chung ngôn ngữ và chung luật chơi với client |
| Database | PostgreSQL 17 | Transaction và ràng buộc chặt, cần cho tiền. PGlite cho máy lập trình |

Không dùng dịch vụ trả phí nào.

## Luồng dữ liệu

```
Điện thoại ── HTTP /api ──► Fastify ─► lệnh (zod kiểm dữ liệu, khóa người chơi, transaction) ─► PostgreSQL
           ◄─ trạng thái mới ─┘
           ◄─ WebSocket /ws ─► vị trí, tinh thể, chat, đấu trực tiếp
```

- Client chỉ gửi ý định, ví dụ "đánh kỹ năng 2". Client không gửi số dư, sát thương hay phần thưởng.
- Mỗi lệnh ghi khóa hàng người chơi (`FOR UPDATE`) rồi trả toàn bộ trạng thái mới, nên giao diện luôn khớp máy chủ.
- `shared/battle.ts` tính trận đấu từng hiệp ở máy chủ. Client nhận danh sách sự kiện và diễn lại bằng 3D.

## Tiền

Sổ cái kép trong `server/src/economy/ledger.ts`. Mỗi giao dịch có mã, khóa chống lặp và tổng bút toán bằng 0. Trigger database chặn sửa và xóa. Trang Kinh tế của quản trị đối soát lại toàn bộ mỗi lần mở.

Rút H: trừ H vào tài khoản tạm giữ → tài chính nhận lệnh → tự chuyển Pi → nhập mã giao dịch → đóng lệnh. Chỉ người đã nhận lệnh mới xác nhận được. Hệ thống không giữ khóa ví và không tự chuyển Pi.

## Chống gian lận

- Giới hạn tần suất theo người chơi và theo IP.
- Server kiểm tốc độ chạy, khoảng cách và thời gian nhặt tinh thể, giới hạn mỗi khung giờ.
- Chợ giới hạn khoảng giá.
- Cờ gian lận cộng điểm và chờ người duyệt, không tự khóa tài khoản.
- Mật khẩu băm bằng scrypt, token chỉ lưu mã băm.

## Hiệu năng

- Mỗi khu vực chỉ tải model của nó và chỉ dựng cảnh khi mở.
- Cây, đá, cỏ vẽ bằng instancing, một lần vẽ cho mỗi loại.
- Mỗi Anh Hùng và Pet có bản nhẹ cho người ở xa và máy yếu.
- Bản đồ đông người chỉ vẽ người gần nhất, bỏ người ngoài khung hình, tự giảm số người và độ phân giải khi khung hình tụt.
- Ba mức đồ họa, tự đoán lần đầu.

Đo ngày 2026-12-26 bằng Chrome trên máy tính, CPU bị hãm 6 lần, 26 người cùng Quảng Trường:

| Mức | Dữ liệu tải lần đầu | Đảo chính | Quảng Trường 26 người |
| --- | --- | --- | --- |
| Thấp | 1,6 MB | 91 hình/giây | 37 hình/giây |
| Trung bình | 1,6 MB | 95 hình/giây | 26 hình/giây |
| Cao | 1,6 MB | 69 hình/giây | 11 hình/giây |

Phép đo này dùng card đồ họa máy tính, nên chưa thay được việc đo trên điện thoại Android thật.

## Đưa lên mạng

Một tiến trình Node phục vụ cả tệp tĩnh, API và WebSocket. Cần đặt sau HTTPS, đặt `NODE_ENV=production`, `DATABASE_URL`, `TRUST_PROXY=1` và `ALLOWED_ORIGINS`. Bản này chạy trên một máy chủ. Trận đang đánh và phòng bản đồ nằm trong bộ nhớ, nên khởi động lại sẽ mất trận đang dở, nhưng không mất tài sản. Khi cần nhiều máy chủ thì tách phần bản đồ thành dịch vụ riêng và chia sẻ trạng thái qua Redis.

## Gắn vào website khác

`/embed.js` tạo một khung chứa game. Máy chủ gửi `Content-Security-Policy: frame-ancestors` theo `EMBED_ORIGINS`, nên chỉ website được khai báo mới đặt được game. Trang quản trị không bao giờ được đặt trong khung.

## iOS và Pi Browser

Client là trang web chuẩn, có manifest để thêm vào màn hình chính. Đăng nhập Pi cần khóa API của chủ dự án nên chưa làm. Hiện dùng tên và mật khẩu. Chỗ cần thêm là một lệnh `auth.pi` trong `server/src/characters`.
