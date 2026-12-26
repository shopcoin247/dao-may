# Cấu hình cân bằng

Tệp này sinh tự động từ `shared/balance.ts` và `shared/catalog.ts`. Đây là giá trị mặc định. Quản trị viên sửa trực tiếp ở trang Cấu hình, mỗi lần sửa là một phiên bản có người sửa, lý do và thời gian.

## Quy tắc kinh tế

- 1 Pi = 100 H = 100 Xu. H đổi sang Xu một chiều.
- H không sinh ra từ việc chơi. H chỉ vào hệ thống qua lệnh nạp được duyệt hoặc điều chỉnh có lý do của quản trị tài chính.
- Đổi tỷ lệ không ảnh hưởng lệnh đã tạo, vì lệnh lưu tỷ lệ và số phiên bản lúc đặt.

## economy

| Khóa | Mặc định |
| --- | --- |
| `economy.hPerPi` | `100` |
| `economy.xuPerH` | `1` |
| `economy.starterXu` | `60` |
| `economy.withdraw.min` | `100` |
| `economy.withdraw.dailyMax` | `5000` |
| `economy.withdraw.maxOpen` | `1` |
| `economy.withdraw.minAccountDays` | `3` |
| `economy.withdraw.minLevel` | `10` |
| `economy.withdraw.enabled` | `true` |
| `economy.deposit.minPi` | `1` |
| `economy.deposit.maxOpen` | `3` |
| `economy.deposit.enabled` | `true` |
| `economy.heroPrice` | `1000` |

## hero

| Khóa | Mặc định |
| --- | --- |
| `hero.maxLevel` | `100` |
| `hero.growth` | `0.08` |
| `hero.expBase` | `60` |
| `hero.expPow` | `1.62` |
| `hero.skillMax` | `10` |
| `hero.skillStep` | `0.05` |
| `hero.skillXu` | `8` |
| `hero.unlock` | `[1,5,12]` |

## gear

| Khóa | Mặc định |
| --- | --- |
| `gear.rarityMult` | `[1,1.7,2.8,4.6,7.2]` |
| `gear.starStep` | `0.18` |
| `gear.maxStar` | `5` |
| `gear.crystalPerStar` | `20` |
| `gear.starXu` | `[2,4,8,15,30]` |
| `gear.dismantle` | `4` |
| `gear.bagMax` | `200` |

## pet

| Khóa | Mặc định |
| --- | --- |
| `pet.maxLevel` | `60` |
| `pet.tierMult.thuong` | `1` |
| `pet.tierMult.hiem` | `1.25` |
| `pet.tierMult.su-thi` | `1.55` |
| `pet.tierMult.huyen-thoai` | `1.9` |
| `pet.tierMult.than-thoai` | `2.2` |
| `pet.baseAtk` | `24` |
| `pet.growth` | `0.09` |
| `pet.expBase` | `20` |
| `pet.expPow` | `1.45` |
| `pet.bonusBase` | `0.03` |
| `pet.bonusPerLevel` | `0.0015` |
| `pet.bagMax` | `60` |

## battle

| Khóa | Mặc định |
| --- | --- |
| `battle.elementAdv` | `1.06` |
| `battle.elementDis` | `0.95` |
| `battle.critMult` | `1.7` |
| `battle.guardCut` | `0.62` |
| `battle.variance` | `0.2` |
| `battle.maxRounds` | `40` |
| `battle.turnSeconds` | `15` |
| `battle.power` | `1.05` |

## tower

| Khóa | Mặc định |
| --- | --- |
| `tower.floors` | `100` |
| `tower.mobHp` | `330` |
| `tower.mobAtk` | `38` |
| `tower.mobDef` | `28` |
| `tower.mobSpd` | `46` |
| `tower.growth` | `1.008` |
| `tower.linear` | `0.06` |
| `tower.bossHp` | `2.1` |
| `tower.bossAtk` | `1.18` |
| `tower.exp` | `26` |
| `tower.expGrowth` | `1.052` |
| `tower.rewardRuns` | `15` |
| `tower.xu` | `1` |
| `tower.crystalPct.trang` | `[1,90,0]` |
| `tower.crystalPct.xanh` | `[1,6,0.6]` |
| `tower.crystalPct.vang` | `[10,2,0.35]` |
| `tower.crystalPct.tim` | `[30,1,0.2]` |
| `tower.crystalPct.do` | `[50,0.5,0.12]` |
| `tower.gearPct` | `14` |
| `tower.foodPct` | `35` |
| `tower.bossEggPct` | `20` |

## farm

| Khóa | Mặc định |
| --- | --- |
| `farm.crops.ca-chua.seed` | `2` |
| `farm.crops.ca-chua.hours` | `1` |
| `farm.crops.ca-chua.yield` | `[50,35,15]` |
| `farm.crops.khoai-tay.seed` | `3` |
| `farm.crops.khoai-tay.hours` | `2` |
| `farm.crops.khoai-tay.yield` | `[45,38,17]` |
| `farm.crops.ngo.seed` | `4` |
| `farm.crops.ngo.hours` | `3` |
| `farm.crops.ngo.yield` | `[40,40,20]` |
| `farm.plots` | `4` |
| `farm.maxPlots` | `12` |
| `farm.plotStep` | `20` |
| `farm.hen` | `10` |
| `farm.coops` | `3` |
| `farm.maxCoops` | `12` |
| `farm.coopStep` | `25` |
| `farm.feedHours` | `12` |
| `farm.maxFeedHours` | `24` |
| `farm.layHours` | `8` |
| `farm.nest` | `3` |
| `farm.waterCut` | `0.1` |
| `farm.firstGrowSec` | `30` |
| `farm.fish.ca-chep.price` | `5` |
| `farm.fish.ca-chep.hours` | `3` |
| `farm.fish.ca-vang.price` | `9` |
| `farm.fish.ca-vang.hours` | `6` |
| `farm.fish.ca-koi.price` | `16` |
| `farm.fish.ca-koi.hours` | `12` |
| `farm.pond` | `3` |
| `farm.maxPond` | `8` |
| `farm.pondStep` | `25` |
| `farm.fishFeedCut` | `0.25` |

## hunt

| Khóa | Mặc định |
| --- | --- |
| `hunt.hours` | `[4,12,22]` |
| `hunt.minutes` | `15` |
| `hunt.reach` | `2.6` |
| `hunt.gatherMs` | `1200` |
| `hunt.respawnSec` | `45` |
| `hunt.kinds.trang.n` | `1.2` |
| `hunt.kinds.trang.min` | `10` |
| `hunt.kinds.trang.max` | `60` |
| `hunt.kinds.trang.cap` | `8` |
| `hunt.kinds.xanh.n` | `0.3` |
| `hunt.kinds.xanh.min` | `3` |
| `hunt.kinds.xanh.max` | `15` |
| `hunt.kinds.xanh.cap` | `2` |
| `hunt.kinds.vang.n` | `0.12` |
| `hunt.kinds.vang.min` | `2` |
| `hunt.kinds.vang.max` | `6` |
| `hunt.kinds.vang.cap` | `1` |
| `hunt.kinds.tim.n` | `0.05` |
| `hunt.kinds.tim.min` | `1` |
| `hunt.kinds.tim.max` | `3` |
| `hunt.kinds.tim.cap` | `1` |
| `hunt.kinds.do.n` | `0.03` |
| `hunt.kinds.do.min` | `1` |
| `hunt.kinds.do.max` | `2` |
| `hunt.kinds.do.cap` | `1` |

## market

| Khóa | Mặc định |
| --- | --- |
| `market.feeH` | `0.1` |
| `market.feeXu` | `0.1` |
| `market.maxOrders` | `10` |
| `market.liveHours` | `72` |
| `market.maxQty` | `99` |
| `market.priceMin` | `0.3` |
| `market.priceMax` | `5` |
| `market.minLevel` | `5` |
| `market.minRarity` | `2` |
| `market.gearBase` | `[10,20,45,110,260]` |
| `market.maxUnitH` | `100000` |

## arena

| Khóa | Mặc định |
| --- | --- |
| `arena.start` | `1000` |
| `arena.k` | `28` |
| `arena.dailyRated` | `10` |
| `arena.range` | `180` |
| `arena.matchWaitSec` | `12` |
| `arena.winXu` | `1` |
| `arena.winCrystal` | `2` |

## guild

| Khóa | Mặc định |
| --- | --- |
| `guild.createXu` | `300` |
| `guild.maxMembers` | `30` |
| `guild.maxLevel` | `10` |
| `guild.expStep` | `500` |
| `guild.buffPerLevel` | `0.01` |
| `guild.dailyDonate` | `50` |
| `guild.joinLevel` | `3` |

## chat

| Khóa | Mặc định |
| --- | --- |
| `chat.maxLen` | `200` |
| `chat.perMinute` | `12` |
| `chat.keep` | `60` |

## checkin

| Khóa | Mặc định |
| --- | --- |
| `checkin.enabled` | `true` |

## Anh Hùng cấp 1

| Hệ | Máu | Công | Thủ | Tốc | Chí mạng | Kỹ năng |
| --- | --- | --- | --- | --- | --- | --- |
| Kim | 513 | 61 | 40 | 58 | 18% | Kim Phong Trảm: Chém 155% công, thêm 30% tỉ lệ chí mạng. Phá Giáp: Gây 135% công, giảm 40% thủ trong 3 lượt. Vạn Kiếm Quy Tông: 5 nhát liên tiếp, mỗi nhát 72% công |
| Mộc | 578 | 54.5 | 44 | 52 | 10% | Thanh Đằng Độc: Gây 125% công và đầu độc 3 lượt. Hồi Xuân: Hồi 18% máu và thêm 4% mỗi lượt. Rừng Thiêng Nổi Giận: Gây 270% công, hồi 16% máu |
| Thủy | 560 | 62.5 | 42 | 60 | 12% | Thủy Tiễn: Gây 140% công, giảm 40% tốc trong 2 lượt. Băng Tường: Khiên băng chặn 26% máu, tăng 30% thủ. Hàn Triều: Gây 260% công và đóng băng 1 lượt |
| Hỏa | 476 | 67.5 | 34 | 55 | 12% | Hỏa Cầu: Gây 150% công và thiêu đốt 2 lượt. Nộ Diễm: Gây 90% công, tăng 40% công trong 3 lượt. Thiên Hỏa Giáng Thế: Gây 310% công và thiêu đốt 3 lượt |
| Thổ | 640 | 50 | 52 | 44 | 8% | Địa Chấn: Gây 140% công, giảm 30% công và 60% hồi máu của địch 2 lượt. Nham Giáp: Khiên đá chặn 30% máu, tăng 20% công. Sơn Băng Địa Liệt: Gây 280% công, 70% làm choáng 1 lượt |

## Pet

| Pet | Phẩm | Hệ | Giá H | Tỉ lệ nở | Kỹ năng |
| --- | --- | --- | --- | --- | --- |
| Chuột | Thường | Thủy | 150 | 14.58% | Cắn Trộm |
| Trâu | Thường | Thổ | 150 | 12.50% | Húc Đất |
| Hổ | Sử thi | Mộc | 1100 | 2.08% | Vuốt Hổ |
| Mèo | Thường | Mộc | 150 | 14.58% | Liếm Vết Thương |
| Rồng | Huyền thoại | Thổ | 8000 | 1.04% | Hơi Thở Rồng |
| Rắn | Sử thi | Hỏa | 1100 | 2.08% | Nọc Ngọc |
| Ngựa | Hiếm | Hỏa | 450 | 5.21% | Phi Nước Đại |
| Dê | Thường | Thổ | 150 | 12.50% | Áo Bông |
| Khỉ | Hiếm | Kim | 450 | 5.21% | Ném Chuối |
| Gà | Thường | Kim | 150 | 12.50% | Gáy Sáng |
| Chó | Hiếm | Thổ | 450 | 5.21% | Trung Thành |
| Lợn | Thường | Thủy | 150 | 12.50% | No Tròn |
| Phượng Hoàng | Thần thoại | Hỏa | 3000 | không nở | Lửa Tái Sinh |
| Đại Bàng | Thần thoại | Kim | 3000 | không nở | Bổ Nhào |
| Kỳ Lân | Thần thoại | Mộc | 3000 | không nở | Cát Tường |
| Rùa Thần | Thần thoại | Thủy | 3000 | không nở | Mai Thần |

## Vật phẩm

| Mã | Tên | Bán bằng | Giá gốc | Kinh nghiệm Pet |
| --- | --- | --- | --- | --- |
| tt-trang | Tinh thể Trắng | H | 1 |  |
| tt-xanh | Tinh thể Xanh lá | H | 3 |  |
| tt-vang | Tinh thể Vàng | H | 8 |  |
| tt-tim | Tinh thể Tím | H | 20 |  |
| tt-do | Tinh thể Đỏ | H | 50 |  |
| ca-chua | Cà chua | XU | 2 | 4 |
| khoai-tay | Khoai tây | XU | 2 | 5 |
| ngo | Ngô | XU | 3 | 6 |
| trung | Trứng gà | XU | 3 | 12 |
| hat-ca-chua | Hạt cà chua | không bán | 2 |  |
| hat-khoai-tay | Hạt khoai tây | không bán | 3 |  |
| hat-ngo | Hạt ngô | không bán | 4 |  |
| ngo-nuong | Ngô nướng | XU | 9 | 26 |
| sup-ca-chua | Súp cà chua | XU | 14 | 42 |
| banh-trung | Bánh trứng mây | XU | 24 | 80 |
| ca-chep | Cá chép mây | XU | 9 | 26 |
| ca-vang | Cá vàng | XU | 16 | 46 |
| ca-koi | Cá koi ngũ sắc | XU | 28 | 84 |
| trung-bi-an | Trứng Bí Ẩn | không bán | 0 |  |

## Công thức nấu

| Món | Nguyên liệu |
| --- | --- |
| Ngô nướng | 3 Ngô |
| Súp cà chua | 4 Cà chua, 2 Khoai tây |
| Bánh trứng mây | 4 Trứng gà, 3 Ngô |

## Kết quả mô phỏng

`tests/battle.test.ts` mô phỏng Anh Hùng do AI điều khiển đấu với nhau và leo tháp. Bài kiểm tra bắt buộc tỉ lệ thắng trung bình của mỗi hệ không lệch quá xa 50%, hệ khắc có lợi thế nhưng không thắng chắc, và tầng 100 vượt được trước cấp tối đa.
