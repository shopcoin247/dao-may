# Đảo Mây

Game nhập vai 3D nhiều người chơi trên những hòn đảo bay. Chơi dọc màn hình bằng một tay, chạy trong trình duyệt điện thoại và máy tính.

![Các màn hình](docs/screenshots/tat-ca-man-hinh.jpg)

## Mở game nhanh

Bấm đúp `ChoiDaoMay.cmd` để bật game và mở trình duyệt, `TatDaoMay.cmd` để tắt. Không cần gõ lệnh.

## Gắn vào website

Người chơi chỉ cần mở trang web, không cài gì. Game cần một máy chủ chạy liên tục, vì tiền, vật phẩm và nhiều người chơi do máy chủ giữ. Hosting chỉ chứa tệp tĩnh thì không đủ.

1. Trên máy chủ có Docker, chép `.env.example` thành `.env`, đặt `POSTGRES_PASSWORD` và `EMBED_ORIGINS=https://website-cua-ban`. Nếu đứng sau proxy của mình thì đặt thêm `TRUST_PROXY=1`.
2. Chạy `docker compose --profile web up -d --build`. Game tự chạy lại khi máy khởi động.
3. Trỏ một tên miền có HTTPS, ví dụ `game.website-cua-ban`, về cổng 8800. Proxy phải cho WebSocket đi qua đường dẫn `/ws`.
4. Dán vào trang web, ngay chỗ muốn hiện game:

```html
<script src="https://game.website-cua-ban/embed.js" data-height="100vh"></script>
```

Website không có trong `EMBED_ORIGINS` sẽ bị trình duyệt chặn, để người khác không lấy game của bạn đặt vào trang của họ.

## Chạy bằng lệnh

Cần Node 24 trở lên. Không cần cài database: máy lập trình dùng PostgreSQL nhúng (PGlite), dữ liệu lưu ở `database/.local`.

```powershell
npm install
```

```powershell
npm run build
```

```powershell
npm run admin:create -- admin super
```

```powershell
npm start
```

- Game: http://localhost:8800
- Trang quản trị: http://localhost:8800/admin
- Mật khẩu quản trị do lệnh `admin:create` tạo ngẫu nhiên, nằm trong tệp `.admin-credentials`. Đừng gửi tệp này cho ai.

Lệnh `admin:create` phải chạy khi máy chủ đang tắt (`TatDaoMay.cmd`). Kho dữ liệu trên máy có khoá: chương trình thứ hai cố mở sẽ bị từ chối, vì hai chương trình cùng ghi sẽ làm hỏng kho.

Sao lưu: tắt game rồi chép cả thư mục `database/.local`.

Khi sửa giao diện: chạy `npm start` ở một cửa sổ, `npm run dev` ở cửa sổ khác rồi mở http://localhost:5180.

## Dùng PostgreSQL

Chép `.env.example` thành `.env`, đặt `POSTGRES_PASSWORD` và `DATABASE_URL=postgres://daomay:<mật khẩu>@127.0.0.1:55432/daomay`, rồi chạy `npm run db:up` và `npm start`. Bảng được tạo tự động lúc khởi động. Bản production bắt buộc có `DATABASE_URL`.

## Kiểm thử

| Lệnh | Kiểm tra |
| --- | --- |
| `npm run typecheck` | Kiểu dữ liệu |
| `npm test` | Luật chiến đấu, kinh tế, chống gian lận, quyền quản trị |
| `npm run test:e2e` | Người mới chơi từ đăng ký tới nạp, bằng Chrome thật |
| `npm run test:multi` | Hai người cùng bản đồ, chat, săn tinh thể, đấu trực tiếp, trang quản trị |
| `npm run test:walk` | Đi lại, gợi ý việc khi lại gần, nuôi cá, bản đồ rộng |
| `npm run test:social` | Chat thế giới, chat riêng, thăm nhà, xoay và mở rộng góc nhìn |
| `npm run test:embed` | Game nằm trong website khác |
| `npm run test:perf` | Tốc độ khung hình với 26 người, CPU bị hãm 6 lần |
| `npm run tour` | Chụp lại ảnh mọi màn hình |

Các lệnh dùng Chrome cần chạy `npm run build` trước. Đặt `TEST_DATABASE_URL` để chạy `npm test` trên PostgreSQL thật.

## Thư mục

| Thư mục | Nội dung |
| --- | --- |
| `client/src` | Giao diện và cảnh 3D: `engine`, `characters`, `battle`, `farming`, `maps`, `marketplace`, `social`, `ui`, `admin` |
| `server/src` | Máy chủ theo từng module: `characters`, `pets`, `equipment`, `farming`, `battle`, `marketplace`, `economy`, `social`, `maps`, `admin` |
| `shared` | Danh mục, công thức cân bằng, luật chiến đấu dùng chung |
| `database/migrations` | Lược đồ database |
| `assets/source`, `assets/original` | Model gốc tải về kèm giấy phép, model tự tạo |
| `tools` | Dựng model, nén model, chụp icon, sinh tài liệu |
| `tests` | Kiểm thử |

## Tài liệu

[Thiết kế game](GAME_DESIGN_DOCUMENT.md), [Kiến trúc](TECHNICAL_ARCHITECTURE.md), [Database](DATABASE_SCHEMA.md), [API](API_DOCUMENTATION.md), [Giấy phép tài sản](ASSET_LICENSE_MANIFEST.md), [Phong cách hình ảnh](ART_STYLE_GUIDE.md), [Cân bằng](BALANCE_CONFIG.md), [Lộ trình](DEVELOPMENT_ROADMAP.md).
