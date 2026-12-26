# API

Tệp này sinh tự động từ mã nguồn bằng `npm run docs:gen`.

Mọi lệnh gọi bằng `POST /api/<tên>`, thân là JSON, kèm `Authorization: Bearer <token>` sau khi đăng nhập.

- Thành công: `{ data, state? }`. Lệnh ghi trả kèm toàn bộ trạng thái mới của người chơi. `auth.*` trả thẳng `{ token }` trong thân.
- Lỗi: `{ error, code }`, mã HTTP 400, 401, 403, 404, 409 hoặc 429.
- Lệnh ghi khóa hàng người chơi và chạy trong một transaction, nên bấm đúp hay gọi song song không nhân đôi kết quả.
- Lệnh liên quan tiền nhận `key` chống lặp: gọi lại cùng `key` không tạo giao dịch thứ hai.

## Lệnh của người chơi

### tower

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `tower.start` | Vào một tầng tháp | `{ floor: integer }` |

### arena

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `arena.find` | Ghép đối thủ cùng tầm. Đội hình người thật do AI điều khiển, không có ai thì gặp bot | không |
| `arena.history` | Lịch sử đấu | không |

### battle

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `battle.act` | Ra đòn trong trận hiện tại | `{ id: string, action: "attack" / "guard" / 0 / 1 / 2, auto?: boolean }` |
| `battle.quit` | Bỏ cuộc (đấu trường tính thua) | `{ id: string }` |

### live

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `live.queue` | Vào hàng chờ đấu trực tiếp | `{ on: boolean }` |

### market

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `market.sell` | Rao bán vật phẩm, trang bị hoặc Pet | `{ kind: "item" / "gear" / "pet", item?: string, id?: integer, qty?: integer, price: integer }` |
| `market.cancel` | Gỡ món đang rao, hàng trả về kho | `{ id: integer }` |
| `market.buy` | Mua món đang rao | `{ id: integer, qty?: integer, price: integer }` |
| `market.list` | Xem hàng trên chợ | `{ kind?: "all" / "item" / "gear" / "pet" / "mine", sort?: "new" / "cheap" / "dear", search?: string, before?: integer }` |
| `market.history` | Lịch sử mua bán của tôi | không |

### auth

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `auth.register` | Tạo tài khoản, trả về token phiên | `{ username: string, password: string }` |
| `auth.login` | Đăng nhập, trả về token phiên | `{ username: string, password: string }` |
| `auth.logout` | Hủy mọi phiên đăng nhập của tài khoản | không |

### config

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `config.get` | Bảng số cân bằng hiện hành | không |

### me

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `me.state` | Toàn bộ trạng thái người chơi, ghi nhận đăng nhập ngày | không |
| `me.rename` | Đổi tên hiển thị | `{ name: string }` |

### player

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `player.view` | Hồ sơ công khai của một người chơi | `{ id: integer }` |

### hero

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `hero.starter` | Chọn anh hùng đầu tiên (miễn phí, kèm Pet Mèo khóa) | `{ el: "kim" / "moc" / "thuy" / "hoa" / "tho" }` |
| `hero.buy` | Mở thêm anh hùng bằng H | `{ el: "kim" / "moc" / "thuy" / "hoa" / "tho" }` |
| `hero.select` | Chọn anh hùng ra trận | `{ el: "kim" / "moc" / "thuy" / "hoa" / "tho" }` |
| `hero.skill` | Nâng cấp kỹ năng bằng Xu | `{ el: "kim" / "moc" / "thuy" / "hoa" / "tho", skill: integer }` |

### quest

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `quest.claim` | Nhận thưởng nhiệm vụ ngày | `{ id: string }` |

### checkin

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `checkin.claim` | Điểm danh 7 ngày | không |

### event

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `event.claim` | Nhận quà sự kiện | `{ id: integer }` |

### pet

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `pet.select` | Chọn Pet đi cùng | `{ id: integer }` |
| `pet.rename` | Đặt tên cho Pet | `{ id: integer, name: string }` |
| `pet.feed` | Cho Pet ăn để lên cấp | `{ id: integer, item: string, qty: integer }` |
| `pet.hatch` | Ấp Trứng Bí Ẩn, ra 1 trong 12 Pet con giáp | không |
| `pet.buy` | Mua thẳng Pet bằng H, không ngẫu nhiên | `{ species: string }` |

### gear

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `gear.equip` | Mặc trang bị cho anh hùng | `{ id: integer, el: "kim" / "moc" / "thuy" / "hoa" / "tho" }` |
| `gear.unequip` | Tháo trang bị | `{ id: integer }` |
| `gear.best` | Tự mặc bộ mạnh nhất | không |
| `gear.star` | Nâng 1 sao bằng tinh thể cùng màu và Xu, luôn thành công | `{ id: integer }` |
| `gear.dismantle` | Phân rã trang bị thành tinh thể | `{ ids: [integer] }` |

### farm

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `farm.seeds` | Mua hạt giống bằng Xu | `{ crop: "ca-chua" / "khoai-tay" / "ngo", qty: integer }` |
| `farm.plant` | Gieo hạt vào các ô trống | `{ crop: "ca-chua" / "khoai-tay" / "ngo", idx: [integer] }` |
| `farm.harvest` | Thu hoạch mọi ô đã chín (hoặc chỉ các ô chọn) | `{ idx?: [integer] }` |
| `farm.plot` | Mở thêm ô đất | không |
| `farm.coop` | Mở thêm chỗ nuôi gà | không |
| `farm.hen` | Mua gà mái | không |
| `farm.feed` | Cho gà ăn nông sản, mỗi con 1 phần | `{ item: "ca-chua" / "khoai-tay" / "ngo" }` |
| `farm.eggs` | Nhặt trứng trong ổ | không |
| `farm.fish` | Mua cá giống thả vào ao | `{ species: "ca-chep" / "ca-vang" / "ca-koi", qty: integer }` |
| `farm.fishfeed` | Cho cá ăn nông sản, mỗi con 1 phần và 1 lần, rút ngắn thời gian lớn còn lại | `{ item: "ca-chua" / "khoai-tay" / "ngo" }` |
| `farm.catch` | Vớt mọi con cá đã lớn | không |
| `farm.pond` | Mở rộng ao thêm 1 chỗ | không |
| `farm.cook` | Nấu món ăn cho Pet | `{ item: string, qty: integer }` |

### island

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `island.place` | Mua và đặt đồ trang trí | `{ deco: string, x: number, z: number, rot: number }` |
| `island.remove` | Dỡ đồ trang trí, hoàn nửa giá | `{ id: integer }` |
| `island.visit` | Thăm đảo của người chơi khác | `{ id: integer }` |
| `island.tour` | Danh sách đảo để ghé thăm: đang chơi, bạn bè, được thả tim nhiều | `{ kind?: "online" / "friends" / "top" }` |
| `island.random` | Chọn ngẫu nhiên một đảo của người chơi gần đây | `{ not?: integer }` |
| `island.like` | Thả tim cho đảo, mỗi ngày một lần mỗi đảo | `{ id: integer }` |
| `island.water` | Tưới cây giúp bạn bè, rút ngắn thời gian lớn | `{ id: integer, idx: integer }` |

### wallet

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `wallet.swap` | Đổi H sang Xu, một chiều | `{ h: integer, key: string }` |
| `wallet.history` | Lịch sử số dư | `{ cur: "H" / "XU", before?: integer }` |
| `wallet.requests` | Các lệnh nạp và rút của tôi | không |

### deposit

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `deposit.request` | Báo đã chuyển ở bên ngoài, chờ quản trị xác nhận. Số H tính theo tỷ lệ tại thời điểm gửi | `{ h: integer, txid: string }` |

### withdraw

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `withdraw.request` | Đặt lệnh rút H. H bị giữ ngay, quản trị chuyển Pi thủ công | `{ h: integer, wallet: string, key: string }` |
| `withdraw.cancel` | Hủy lệnh rút khi chưa được nhận xử lý | `{ id: integer }` |

### friends

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `friends.list` | Danh sách bạn và lời mời | không |
| `friends.search` | Tìm người chơi theo tên | `{ name: string }` |
| `friends.add` | Gửi lời mời, hoặc đồng ý nếu bên kia đã mời | `{ id: integer }` |
| `friends.remove` | Hủy bạn hoặc từ chối lời mời | `{ id: integer }` |

### chat

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `chat.send` | Gửi tin nhắn | `{ ch: "world" / "guild" / "dm", to?: integer, text: string }` |
| `chat.history` | Tin nhắn gần đây của kênh | `{ ch: "world" / "guild" / "dm", to?: integer }` |
| `chat.threads` | Danh sách hội thoại riêng, mới nhất trước | không |
| `chat.read` | Đánh dấu đã đọc hội thoại riêng | `{ id: integer }` |
| `chat.block` | Chặn hoặc bỏ chặn một người chơi. Chặn thì hủy luôn kết bạn | `{ id: integer, on: boolean }` |
| `chat.report` | Tố cáo người chơi | `{ id: integer, message?: integer, reason: string }` |

### guild

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `guild.list` | Danh sách bang hội | `{ name?: string }` |
| `guild.members` | Thành viên bang của tôi | không |
| `guild.create` | Lập bang bằng Xu | `{ name: string }` |
| `guild.join` | Vào bang | `{ id: integer }` |
| `guild.leave` | Rời bang. Bang chủ rời thì chuyển quyền, hết người thì giải tán | không |
| `guild.manage` | Bang chủ: phong phó bang, hạ chức, mời ra; phó bang: mời thành viên ra | `{ id: integer, act: "officer" / "member" / "kick" }` |
| `guild.notice` | Sửa thông báo bang | `{ text: string }` |
| `guild.donate` | Góp Xu xây bang, tăng cấp bang | `{ xu: integer }` |

### board

| Lệnh | Việc làm | Dữ liệu gửi |
| --- | --- | --- |
| `board.get` | Bảng xếp hạng: lực chiến, tháp, đấu trường, nông trại, bang hội | `{ kind: "power" / "tower" / "arena" / "farm" / "guild" }` |

## Lệnh quản trị

Gọi `POST /api/admin/<tên>`. Vai trò `super` làm được mọi việc.

### login

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `login` | Đăng nhập quản trị, phiên 12 giờ | công khai | `{ username: string, password: string }` |

### me

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `me` | Phiên hiện tại | support, operator, finance | không |

### dashboard

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `dashboard` | Tổng quan: online, người chơi, việc chờ, kinh tế | support, operator, finance | không |

### economy

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `economy.report` | Báo cáo kinh tế: lưu thông, nguồn vào ra theo loại, đối soát sổ cái | support, operator, finance | `{ days?: integer }` |

### players

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `players.search` | Tìm người chơi theo tên hoặc mã | support, operator, finance | `{ q?: string }` |
| `players.view` | Chi tiết người chơi | support, operator, finance | `{ id: integer }` |
| `players.sanction` | Khóa, mở khóa, cấm chat, khóa giao dịch | support, operator, finance | `{ id: integer, act: "ban" / "unban" / "mute" / "unmute" / "lock" / "unlock", hours?: number, reason: string }` |
| `players.adjust` | Cộng hoặc trừ H, Xu kèm lý do. Có khóa chống lặp | finance | `{ id: integer, cur: "H" / "XU", amount: integer, reason: string, key: string }` |
| `players.grant` | Tặng vật phẩm, Pet hoặc trang bị | operator | `{ id: integer, item?: string, qty?: integer, pet?: string, gearRarity?: integer, reason: string }` |

### deposits

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `deposits.list` | Lệnh nạp | finance, support | `{ status?: string }` |
| `deposits.decide` | Duyệt (cộng H theo tỷ lệ đã chốt trong lệnh) hoặc từ chối | finance | `{ id: integer, approve: boolean, note?: string }` |

### withdrawals

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `withdrawals.list` | Lệnh rút | finance, support | `{ status?: string }` |
| `withdrawals.claim` | Nhận xử lý để người khác không chuyển trùng | finance | `{ id: integer }` |
| `withdrawals.paid` | Xác nhận đã tự chuyển Pi, nhập mã giao dịch. Lúc này H mới rời hệ thống | finance | `{ id: integer, txid: string }` |
| `withdrawals.reject` | Từ chối, trả H về ví người chơi | finance | `{ id: integer, note: string }` |

### config

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `config.get` | Cấu hình hiện hành, mặc định và lịch sử | support, operator, finance | không |
| `config.set` | Đổi một con số cân bằng, tạo phiên bản mới. Mục economy cần quyền tài chính | operator, finance | `{ path: string, value: bất kỳ, reason: string, version: integer }` |

### events

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `events.list` | Mọi sự kiện | support, operator, finance | không |
| `events.create` | Tạo sự kiện nhân thưởng, săn tinh thể hoặc phát quà | operator | `{ title: string, detail?: string, kind: "drop" / "exp" / "farm" / "hunt" / "gift", mult?: number, reward?: { xu?: integer, items?: object }, starts: number, ends: number }` |
| `events.stop` | Dừng sự kiện | operator | `{ id: integer }` |

### market

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `market.list` | Món đang rao và giao dịch gần đây | support, operator, finance | không |
| `market.remove` | Gỡ món vi phạm, trả hàng cho người bán | operator | `{ id: integer, reason: string }` |

### ledger

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `ledger.list` | Nhật ký giao dịch, lọc theo mã hoặc loại | finance, support | `{ q?: string }` |

### fraud

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `fraud.list` | Cờ gian lận | support, operator, finance | không |
| `fraud.decide` | Bỏ qua hoặc xác nhận cờ gian lận | support, operator, finance | `{ id: integer, status: "cleared" / "confirmed" }` |

### reports

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `reports.list` | Tố cáo | support, operator, finance | không |
| `reports.close` | Đóng tố cáo, có thể ẩn tin nhắn | support, operator | `{ id: integer, hide?: boolean }` |

### board

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `board.reset` | Đưa điểm Đấu Trường của một người về mốc đầu | operator | `{ id: integer, reason: string }` |

### audit

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `audit.list` | Nhật ký quản trị | super | không |

### admins

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `admins.list` | Danh sách quản trị viên | super | không |
| `admins.create` | Thêm quản trị viên | super | `{ username: string, password: string, role: "support" / "operator" / "finance" / "super" }` |
| `admins.active` | Bật hoặc tắt quản trị viên | super | `{ id: integer, active: boolean }` |

### catalog

| Lệnh | Việc làm | Vai trò | Dữ liệu gửi |
| --- | --- | --- | --- |
| `catalog` | Danh mục vật phẩm, Pet để chọn nhanh | support, operator, finance | không |

## WebSocket `/ws`

Tin đầu tiên phải là `{ t: "auth", token }` trong 5 giây. Mã đóng: 4001 phiên sai, 4002 mở ở thiết bị khác, 4003 bị khóa.

| Client gửi | Ý nghĩa |
| --- | --- |
| `{t:"join", map}` | vào `plaza` hoặc `hunt` |
| `{t:"leave", map}` | rời đúng bản đồ đó |
| `{t:"move", x, z, r, m}` | vị trí, hướng, đang chạy; server kiểm tốc độ |
| `{t:"emote", e}` | wave, dance, jump, sit, heart, laugh |
| `{t:"gather", id}` rồi `{t:"gathered"}` | nhặt tinh thể; server kiểm khoảng cách và thời gian |

| Server gửi | Ý nghĩa |
| --- | --- |
| `ready`, `room`, `in`, `out`, `mv`, `fix` | kết nối, phòng, người vào ra, vị trí mỗi 120ms, trả về vị trí hợp lệ |
| `hunt`, `gem+`, `gem-`, `gathering`, `got` | săn tinh thể |
| `live`, `round`, `nomatch` | đấu trực tiếp |
| `chat`, `friend`, `sold`, `toast`, `refresh`, `config` | tin nhắn, thông báo, yêu cầu tải lại trạng thái hoặc cấu hình |
