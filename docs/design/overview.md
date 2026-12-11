# Thiết kế màn Tổng quan

## 1. Mục đích

Màn Tổng quan trả lời trong khoảng 10 giây:

1. Nhóm đang có bao nhiêu phòng?
2. Bảy ngày tới bận đến mức nào?
3. Những lịch nào sắp diễn ra?
4. Phòng nào đang được dùng nhiều nhất?

Người dùng chính là người điều phối lịch và trưởng nhóm. Họ cần thấy tình hình trước khi quyết định đặt phòng, điều chuyển lịch hoặc nhắc người khác.

## 2. Quyết định thiết kế và lý do

| Quyết định | Lý do |
|---|---|
| Tổng quan là màn mặc định | Người điều phối mở web là thấy ngay tình hình, không phải bấm thêm. |
| Dùng cửa sổ 7 ngày cuốn chiếu từ hôm nay | Đủ dài để thấy tuần làm việc, đủ ngắn để số liệu còn dễ hiểu. Không phụ thuộc "tuần này" bị cắt giữa tuần. |
| 4 chỉ số: số phòng, số lịch, số giờ đã đặt, tỷ lệ lấp đầy | Trả lời lần lượt: có bao nhiêu phòng, có bao nhiêu việc, tốn bao nhiêu thời gian, mức sử dụng thực tế. |
| Không dùng biểu đồ | Dữ liệu nhỏ, 4 con số và một danh sách là đủ. Biểu đồ làm tăng độ phức tạp mà không thêm quyết định. |
| Có dòng "phòng được đặt nhiều nhất" | Gợi ý nhanh phòng nào sắp quá tải để cân nhắc điều phối. |
| Danh sách "Lịch sắp tới" tối đa 5 dòng | Đủ để nhìn việc gần nhất, không biến Tổng quan thành màn Lịch của tôi thứ hai. |
| Bỏ qua lịch đã hủy ở mọi nơi | Lịch hủy không còn chiếm phòng, không được làm sai tỷ lệ lấp đầy. |
| Không thêm bộ lọc ngày | Bộ lọc là việc của màn khác; Tổng quan phải mở ra là dùng được ngay. |

## 3. Định nghĩa số liệu

Tất cả số liệu tính trên dữ liệu thật trong SQLite và **chỉ tính lịch có `cancelled_at IS NULL`**.

- **Hôm nay (`asOf`)**: ngày hiện tại của máy chủ, định dạng `YYYY-MM-DD`.
- **Cửa sổ 7 ngày**: từ `asOf` đến `asOf + 6 ngày`, tính cả hai đầu.
- **Giờ mở cửa**: `08:00`–`17:00`, tức 540 phút mỗi phòng mỗi ngày.
- **Số phòng**: tổng số dòng trong bảng `rooms`. Phiên bản này chưa có phòng ngừng sử dụng.
- **Số lịch**: số lịch còn hiệu lực có `date` nằm trong cửa sổ 7 ngày. Tiêu chí này chỉ xét ngày, không loại lịch nằm ngoài giờ mở cửa; lịch `18:00–19:00` vẫn được đếm vào số lịch nhưng không đóng góp phút nào.
- **Số phút đã đặt**: với mỗi lịch, lấy phần giao nhau giữa `[start_time, end_time]` và `[08:00, 17:00]`, cộng lại. Lịch ngoài giờ mở cửa không được tính vào tỷ lệ lấp đầy.
  - Ví dụ: lịch `07:30–09:00` chỉ tính 60 phút (08:00–09:00).
  - Ví dụ: lịch `16:30–18:00` chỉ tính 30 phút (16:30–17:00).
  - API đã chặn hai lịch trùng giờ trong cùng phòng bằng lỗi `409`, nên không có chuyện hai lịch cùng phòng bị cộng trùng phút.
- **Tổng dung lượng**: `số phòng × 540 phút × 7 ngày`.
- **Tỷ lệ lấp đầy**: `số phút đã đặt / tổng dung lượng × 100`, làm tròn 1 chữ số thập phân. Nếu tổng dung lượng bằng 0 thì trả `0`.
- **Phòng được đặt nhiều nhất**: phòng có tổng số phút đã đặt lớn nhất trong cửa sổ 7 ngày. Hòa thì chọn theo tên tăng dần. Trả `null` nếu **tổng số phút đã đặt của cả cửa sổ bằng 0** (kể cả trường hợp có lịch nhưng toàn bộ nằm ngoài 08:00–17:00).
- **Lịch sắp tới**: lịch còn hiệu lực có `date >= asOf`, sắp xếp theo `date` tăng dần rồi `start_time` tăng dần, lấy tối đa 5 dòng. Không giới hạn ở 7 ngày để vẫn thấy việc xa hơn.

## 4. Hợp đồng API

### `GET /api/overview`

Trả `200` với cấu trúc dưới đây. Ví dụ được **rút gọn**: mảng `upcoming` thực tế có thể có nhiều phần tử hơn, tối đa 5; số phần tử do dữ liệu quyết định, không phải bằng `totals.bookings`.

```json
{
  "asOf": "2026-12-11",
  "window": {
    "from": "2026-12-11",
    "to": "2026-12-17",
    "days": 7,
    "openTime": "08:00",
    "closeTime": "17:00"
  },
  "rooms": {
    "total": 3
  },
  "totals": {
    "bookings": 3,
    "bookedMinutes": 210,
    "capacityMinutes": 11340,
    "occupancyRate": 1.9
  },
  "busiestRoom": {
    "id": 3,
    "name": "Phòng Mai",
    "bookedMinutes": 90
  },
  "upcoming": [
    {
      "id": 1,
      "roomId": 1,
      "roomName": "Phòng Sen",
      "owner": "Nam",
      "title": "Họp nhóm tuần",
      "date": "2026-12-14",
      "startTime": "09:00",
      "endTime": "10:00"
    }
  ]
}
```

Quy tắc:

- `busiestRoom` là `null` nếu tổng số phút đã đặt trong cửa sổ 7 ngày bằng 0, kể cả khi có lịch nhưng toàn bộ nằm ngoài giờ mở cửa.
- `upcoming` là mảng rỗng nếu không có lịch sắp tới.
- Không trả lịch đã hủy trong bất kỳ trường nào.
- Không cần tham số truy vấn.
- Lỗi bất ngờ trả `500` với `{error: "Không tải được tổng quan"}`.

### Luồng dữ liệu

```mermaid
flowchart LR
    A[Overview.jsx] -->|GET /api/overview| B[server/index.js]
    B --> C[(SQLite: rooms, bookings)]
    C --> B
    B -->|JSON tổng hợp| A
    A --> D[4 thẻ chỉ số]
    A --> E[Dòng phòng bận nhất]
    A --> F[Danh sách lịch sắp tới]
```

## 5. Giao diện

### Điều hướng

- Thêm mục **Tổng quan** đầu tiên trong menu, trước **Phòng họp**.
- Màn mặc định khi mở app là **Tổng quan**.
- Tiêu đề trang là **Tổng quan**.

### Bố cục từ trên xuống

1. Dòng phụ: `7 ngày tới · Thứ Sáu, 11/12 – Thứ Năm, 17/12`.
2. Bốn thẻ chỉ số, lưới tự co giãn:
   - **Phòng họp**: `3`, gợi ý `đang hoạt động`.
   - **Lịch 7 ngày tới**: `3`, gợi ý `không tính lịch đã hủy`.
   - **Giờ đã đặt**: `3 giờ 30 phút`, gợi ý `trong giờ 08:00–17:00`.
   - **Tỷ lệ lấp đầy**: `1,9%`, gợi ý `trên 7 ngày`.
3. Dòng nhấn: `Phòng được đặt nhiều nhất 7 ngày tới: Phòng Mai (1 giờ 30 phút).`
   - Nếu `busiestRoom` là `null`, **ẩn hoàn toàn dòng nhấn**; không hiện câu thay thế.
4. Khối **Lịch sắp tới**:
   - Tiêu đề khối và nút **Đặt phòng** ở bên phải.
   - Nút **Đặt phòng** chuyển sang màn Đặt phòng với phòng mặc định của form, không chọn sẵn phòng nào.
   - Mỗi lịch là một thẻ: tiêu đề lịch, tên phòng, người đặt, ngày và giờ.
   - Tối đa 5 thẻ.
   - Không có lịch: chỉ hiện `Chưa có lịch nào sắp tới.` trong khối; **không thêm nút Đặt phòng thứ hai** vì nút ở tiêu đề khối đã có.

### Định dạng hiển thị

- Ngày: dùng đúng hàm `formatDate` đã có trong `MyBookings.jsx` (ví dụ `Thứ Hai, 14/12`). Được phép thêm đúng từ khóa `export` vào khai báo hàm này để `Overview.jsx` import; không được đổi logic của hàm. Đây là ngoại lệ duy nhất được phép sửa `MyBookings.jsx`.
- Giờ: `09:00–10:00`.
- Thời lượng: dưới 60 phút hiện `45 phút`; từ 60 phút hiện `1 giờ`, `1 giờ 30 phút`.
- Tỷ lệ: một chữ số thập phân, dùng dấu phẩy tiếng Việt (ví dụ `1,9%`).

### Trạng thái

- Đang tải: `Đang tải tổng quan...`.
- Lỗi tải: `Không tải được tổng quan` và nút **Thử lại**.
- Không có dữ liệu: vẫn hiện 4 thẻ, với giá trị `0`, `0`, `0 phút`, `0,0%`; khối lịch sắp tới chỉ có câu `Chưa có lịch nào sắp tới.`

## 6. Tệp cần sửa

- `server/index.js`: thêm route `GET /api/overview` và các hàm tính ngày/phút.
- `src/Overview.jsx`: component mới.
- `src/main.jsx`: thêm màn `overview`, mục menu, đặt làm màn mặc định.
- `src/styles.css`: thêm lớp cho thẻ chỉ số, dòng nhấn, danh sách sắp tới.

Không sửa `server/db.js`, `src/Rooms.jsx`, `src/BookingForm.jsx`, `src/MyBookings.jsx` trừ khi thật cần thiết.

Bộ khởi động đã có sẵn `scripts/check-overview.mjs` và lệnh `npm run check:overview`. Đây là bài kiểm tra nghiệm thu; không sửa script để làm nó dễ đạt hơn.

## 7. Tiêu chí nghiệm thu

- [ ] Menu có **Tổng quan** ở đầu và mở được màn Tổng quan.
- [ ] Mở app lần đầu thấy màn Tổng quan.
- [ ] Bốn thẻ chỉ số khớp với `GET /api/overview`.
- [ ] Số liệu lấy từ SQLite, không hard-code; đổi dữ liệu trong DB thì số liệu đổi theo.
- [ ] Lịch đã hủy không làm tăng số lịch, số phút, tỷ lệ lấp đầy và không xuất hiện trong "Lịch sắp tới".
- [ ] Lịch ngoài giờ 08:00–17:00 chỉ được tính phần giao với giờ mở cửa; vẫn được đếm vào "Số lịch".
- [ ] `busiestRoom` là `null` khi tổng số phút đã đặt bằng 0; khi đó giao diện ẩn dòng nhấn.
- [ ] "Lịch sắp tới" sắp xếp đúng và tối đa 5 dòng.
- [ ] Có trạng thái đang tải, lỗi và rỗng.
- [ ] `npm run build` sạch.
- [ ] Các màn Phòng họp, Đặt phòng, Lịch của tôi vẫn hoạt động như cũ.

## 8. Cách kiểm tra lịch đã hủy

1. Chạy server và web.
2. Gọi `GET /api/overview`, ghi lại `totals.bookings` và `totals.bookedMinutes`.
3. Tạo một lịch mới trong 7 ngày tới, **có khung giờ giao với 08:00–17:00**, bằng `POST /api/bookings`.
4. Gọi lại `GET /api/overview`: hai số phải tăng tương ứng.
5. Hủy lịch vừa tạo bằng `PATCH /api/bookings/:id/cancel`.
6. Gọi lại `GET /api/overview`: hai số phải quay về giá trị ban đầu.
7. Mở giao diện: lịch vừa hủy không xuất hiện trong "Lịch sắp tới".

Có thể chạy tự động bằng `npm run check:overview` khi server đang chạy.

## 9. Ngoài phạm vi

- Không làm biểu đồ.
- Không làm bộ lọc ngày, phòng hay người đặt.
- Không làm xuất Excel/PDF.
- Không làm đăng nhập, phân quyền.
- Không thêm thư viện mới.
- Không đổi cấu trúc bảng dữ liệu.
