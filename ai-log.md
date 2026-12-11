# Nhật ký giao việc — Ex14: Bộ khởi động cho thành viên mới

## 1. Lời giao đã dùng

Lời giao mẫu nằm tại `docs/assignment-prompt.md`. Nguyên văn:

```text
Bạn là thành viên mới của nhóm đặt phòng. Chỉ dùng các tệp trong thư mục dự án này; không đọc hội thoại cũ.

Hãy đọc theo thứ tự:
1. AGENTS.md
2. docs/design/overview.md
3. docs/handoff.md

Nhiệm vụ: dựng màn "Tổng quan" đúng thiết kế trong docs/design/overview.md.

Ràng buộc:
- Giữ nguyên hành vi các màn Phòng họp, Đặt phòng, Lịch của tôi.
- Số liệu lấy từ SQLite, bỏ qua mọi lịch đã hủy.
- Không thêm thư viện, không đổi cấu trúc bảng dữ liệu.
- Chạy npm run build và npm run check:overview khi server đang chạy.
- Không commit, không push.

Khi xong, báo:
- Các tệp đã sửa.
- Kết quả build và check.
- Cách bạn kiểm tra lịch đã hủy không bị đếm.
- Chỗ nào trong tài liệu bạn thấy thiếu hoặc mâu thuẫn (nếu có).

Nếu tài liệu thiếu hoặc mâu thuẫn, hỏi lại đúng một câu trước khi sửa.
```

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | Nguyên văn lời giao mẫu ở trên, chạy trong thư mục sạch `_tests/ex14-round1`, không kèm hội thoại cũ. | Sửa `server/index.js`, thêm `src/Overview.jsx`, sửa `src/main.jsx`, `src/styles.css`, thêm `export` cho `formatDate` trong `src/MyBookings.jsx`. Build sạch. `npm run check:overview` đạt 19/19. Tự chọn câu `Phòng được đặt nhiều nhất 7 ngày tới: chưa có lịch nào.` khi `busiestRoom = null`. Hỏi đúng một câu về câu chữ trường hợp null; nêu thêm 5 chỗ tài liệu mơ hồ. | Đọc toàn bộ code đã sửa; chạy lại `npm run build` và `npm run check:overview`; đối chiếu payload API với hợp đồng; kiểm tra truy vấn có `cancelled_at IS NULL`; so từng mục trong báo cáo với `docs/design/overview.md` và `docs/handoff.md`. Ghi nhận 6 điểm cần sửa tài liệu. |
| 2 | Cùng nguyên văn lời giao mẫu, chạy trong thư mục sạch `_tests/ex14-round2` sau khi đã sửa tài liệu. | Sửa cùng 5 tệp; build sạch; `npm run check:overview` đạt 19/19; trả `busiestRoom: null` khi tổng số phút bằng 0 và ẩn dòng nhấn; dùng `formatDate` được export đúng như tài liệu cho phép. Không có câu hỏi chặn. Nêu 8 điểm nhỏ còn mơ hồ. | Chạy lại build/check; đọc code; kiểm tra riêng nhánh `busiestRoom = null`; kiểm tra thứ tự `upcoming` và tie-break; đối chiếu báo cáo với tài liệu; chốt code vào thư mục bài làm, bỏ nút **Đặt phòng** trùng trong trạng thái rỗng, sửa nốt tài liệu, chạy lại build/check và chụp evidence. |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- **Lệch gì:** Ở vòng 1, tài liệu chỉ nói `busiestRoom` có thể là `null` nhưng không nói giao diện hiển thị gì khi đó. Agent tự đặt câu `Phòng được đặt nhiều nhất 7 ngày tới: chưa có lịch nào.` và hỏi lại câu chữ. Ngoài ra, để dùng đúng hàm `formatDate`, agent buộc phải sửa `src/MyBookings.jsx` (thêm `export`) trong khi `docs/design/overview.md` lại dặn hạn chế sửa tệp này.
- **Phát hiện bằng cách nào:** Đọc báo cáo vòng 1, đối chiếu `src/Overview.jsx` với mục §3 và §5 của `docs/design/overview.md`; thấy nhánh `busiestRoom = null` không có trong thiết kế giao diện. Kiểm tra `git`-less diff bằng cách so từng tệp với bản gốc, thấy `MyBookings.jsx` bị sửa một từ.
- **Đã xử lý và kiểm lại ra sao:** Sửa `docs/design/overview.md`: định nghĩa `busiestRoom = null` khi tổng số phút đã đặt bằng 0 (kể cả có lịch ngoài giờ mở cửa), quy định **ẩn hoàn toàn dòng nhấn** khi null; cho phép rõ ràng việc thêm `export` vào `formatDate`. Bổ sung các điểm còn mơ hồ khác vào `docs/handoff.md`: lịch ngoài giờ vẫn đếm vào số lịch, `check:overview` cần server 5191, định dạng `0 phút`/`0,0%`, nút Đặt phòng không chọn sẵn phòng, không lặp nút trong trạng thái rỗng. Chạy lại vòng 2 bằng đúng lời giao mẫu: agent làm đúng nhánh null, ẩn dòng nhấn, build sạch, 19/19 PASS. Sau đó tôi bỏ nút **Đặt phòng** trùng ở trạng thái rỗng, chạy lại `npm run build` và `npm run check:overview` trên thư mục bài làm chính thức: build sạch, 19/19 PASS. Evidence: `evidence/ex14-overview.png`, `evidence/ex14-overview-api.png`, `evidence/ex14-check-overview.txt`.

## 3. Kết quả kiểm tra cuối

```text
npm run build
→ vite v7.1.5 building for production...
→ ✓ 32 modules transformed.
→ ✓ built in 377ms

npm run check:overview
→ 19/19 PASS
→ Tất cả kiểm tra đều đạt.
```

Ảnh minh chứng:

- `evidence/ex14-overview.png`: màn Tổng quan với 4 thẻ chỉ số, dòng phòng bận nhất và 3 lịch sắp tới.
- `evidence/ex14-overview-api.png`: payload `GET /api/overview`.
- `evidence/ex14-check-overview.txt`: toàn bộ kết quả kiểm tra, gồm bước tạo lịch, hủy lịch và xác nhận số liệu quay về ban đầu.
