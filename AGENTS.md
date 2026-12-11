# AGENTS.md — Ứng dụng đặt phòng họp

Tài liệu này là nguồn sự thật duy nhất cho người mới. Không cần đọc hội thoại cũ.

## 1. Dự án là gì

Web nội bộ cho nhóm đặt phòng họp. Người dùng xem danh sách phòng, đặt phòng, xem lịch của mình, hủy lịch và đổi giờ. Màn **Tổng quan** là màn mới cần dựng; thiết kế chi tiết nằm ở `docs/design/overview.md`.

## 2. Chạy dự án

Yêu cầu Node.js 22.13 trở lên.

```text
npm install
npm run server      # API tại http://localhost:5191
npm run dev         # web tại http://localhost:5190
npm run build       # kiểm tra build
npm run show:bookings
```

- Chạy `npm run server` và `npm run dev` ở hai cửa sổ terminal.
- Chỉ chạy một dự án trong cùng lúc để tránh nhầm cổng.
- Muốn dữ liệu về ban đầu: tắt server, xóa `server/data.db`, chạy lại `npm run server`.
- `server/data.db` là dữ liệu thật, không commit.

## 3. Cấu trúc chính

```text
src/main.jsx           Khung app, điều hướng giữa các màn
src/Overview.jsx       Màn Tổng quan
src/Rooms.jsx          Danh sách phòng
src/BookingForm.jsx    Form đặt phòng
src/MyBookings.jsx     Lịch của tôi, hủy lịch, đổi giờ
src/styles.css         Toàn bộ giao diện
server/index.js        HTTP API, không dùng framework
server/db.js           SQLite qua node:sqlite, seed và migration
server/show-bookings.js Xem nhanh bảng bookings
scripts/check-overview.mjs Bài kiểm tra nghiệm thu màn Tổng quan
docs/design/           Thiết kế màn hình và hợp đồng API
docs/handoff.md        Trạng thái bàn giao
docs/assignment-prompt.md Lời giao mẫu cho người mới
```

## 4. Dữ liệu

`rooms(id, name, capacity)`

`bookings(id, room_id, owner, title, date, start_time, end_time, cancelled_at)`

- `date` dạng `YYYY-MM-DD`; `start_time`, `end_time` dạng `HH:MM`.
- `cancelled_at IS NULL`: lịch còn hiệu lực.
- `cancelled_at` khác `NULL`: lịch đã hủy.
- **Không xóa dòng trong `bookings`.** Hủy lịch là ghi `cancelled_at`.
- **Lịch đã hủy không được đếm** trong bất kỳ số liệu, thống kê hay danh sách "sắp tới" nào.

## 5. Quy ước code và giao diện

- React function component, dùng `fetch`, không thêm thư viện nếu không cần.
- API trả JSON. Lỗi dạng `{error: "..."}`:
  - `400` dữ liệu không hợp lệ.
  - `404` không tìm thấy.
  - `409` trùng giờ hoặc vi phạm quy tắc nghiệp vụ.
- Màu chính `#b3121b`; nút bo góc `8px`.
- Ngày hiển thị dạng `Thứ Hai, 14/12`; giờ dạng `09:00–10:00`.
- Danh sách dùng thẻ, không dùng bảng.
- Không dùng `confirm()` hay `alert()`; xác nhận ngay trên thẻ.
- Toàn bộ chữ trên giao diện và thông báo lỗi dùng tiếng Việt.
- Không commit, không push trừ khi được yêu cầu rõ ràng.
- Không đưa khóa API, mật khẩu hay tệp cấu hình MCP lên GitHub.

## 6. Quy tắc nghiệp vụ bắt buộc

1. Số liệu của Tổng quan phải lấy từ SQLite, không hard-code.
2. Mọi phép đếm/tổng phải bỏ qua lịch có `cancelled_at` khác `NULL`.
3. "Hôm nay" lấy theo ngày của máy chủ, không hard-code ngày seed.
4. Không sửa hành vi đặt phòng, hủy lịch, đổi giờ hiện có nếu nhiệm vụ không yêu cầu.
5. Không thêm thư viện biểu đồ, UI kit hay thư viện ngày tháng.

## 7. Định nghĩa hoàn thành

- `npm run build` chạy sạch.
- Mở `http://localhost:5190`, thấy mục **Tổng quan** trên menu và màn Tổng quan hiển thị đúng thiết kế.
- API `GET /api/overview` trả đúng hợp đồng trong `docs/design/overview.md`.
- Kiểm được trường hợp lịch đã hủy không bị đếm.
- Không có lỗi trong console trình duyệt.
- Không thay đổi hành vi các màn Phòng họp, Đặt phòng, Lịch của tôi.
