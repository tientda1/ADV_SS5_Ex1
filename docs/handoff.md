# Bàn giao — màn Tổng quan

## Trạng thái hiện tại

- App đặt phòng đã chạy được: xem phòng, đặt phòng, lịch của tôi, hủy lịch, đổi giờ.
- Chưa có màn **Tổng quan**.
- Thiết kế màn Tổng quan đã chốt trong `docs/design/overview.md`.
- Bộ tài liệu này đủ để người mới dựng màn Tổng quan mà không cần đọc hội thoại cũ.

## Đã chốt

- Tổng quan là màn mặc định, nằm đầu menu.
- Cửa sổ số liệu là 7 ngày cuốn chiếu, từ hôm nay đến hôm nay + 6 ngày.
- Giờ mở cửa để tính lấp đầy là 08:00–17:00.
- Chỉ tính lịch có `cancelled_at IS NULL`.
- Bốn chỉ số: số phòng, số lịch, số giờ đã đặt, tỷ lệ lấp đầy.
- Danh sách "Lịch sắp tới" tối đa 5 dòng.
- Không thêm thư viện và không đổi cấu trúc dữ liệu.

## Việc cần làm

1. Đọc `AGENTS.md`.
2. Đọc `docs/design/overview.md`.
3. Dựng đúng thiết kế, không mở rộng phạm vi.
4. Chạy `npm run build` và `npm run check:overview` khi server đang chạy.
5. Báo lại: tệp đã sửa, kết quả build, cách đã kiểm tra lịch hủy.

## Cạm bẫy đã biết

- Quên `cancelled_at IS NULL` sẽ làm sai mọi số liệu.
- Cộng thời lượng bằng `end_time - start_time` mà không cắt theo 08:00–17:00 sẽ làm tỷ lệ lấp đầy sai.
- Lịch ngoài 08:00–17:00 vẫn được đếm vào "Số lịch" nhưng không được cộng phút.
- Nếu tổng số phút đã đặt bằng 0 thì `busiestRoom` phải là `null` và giao diện ẩn dòng nhấn; đừng hiện "chưa có lịch nào" máy móc.
- Hard-code ngày seed (14/12, 15/12) sẽ sai khi chạy ngày khác.
- Dùng `new Date('2026-12-14')` có thể lệch múi giờ; hãy tách chuỗi `YYYY-MM-DD` thành năm/tháng/ngày.
- Đổi màn mặc định nhưng quên thêm tiêu đề trong `TITLES` sẽ làm tiêu đề trống.
- API chạy cổng 5191, web chạy cổng 5190; đừng gọi nhầm cổng.
- `npm run check:overview` gọi API cổng 5191, nên phải chạy `npm run server` trước.
- Nếu server đang giữ `data.db`, đừng xóa tệp khi server còn chạy.
- Được phép thêm `export` vào hàm `formatDate` trong `MyBookings.jsx`; không đổi logic hàm.
- Nút **Đặt phòng** ở Tổng quan mở form với phòng mặc định, không chọn sẵn phòng.
- Khi danh sách sắp tới rỗng, chỉ hiện câu thông báo; không lặp lại nút **Đặt phòng** thứ hai.
- Khi không có dữ liệu, định dạng vẫn là `0 phút` và `0,0%`, không phải `0` trần.

## Câu hỏi còn mở

Không có. Nếu tài liệu mâu thuẫn, hỏi người giao việc đúng một câu rồi mới sửa.

## Cách kiểm nhanh

```text
npm run server
npm run dev
npm run check:overview
npm run build
```

Mở `http://localhost:5190`:

1. Thấy màn Tổng quan ngay khi mở.
2. Bốn thẻ chỉ số có số.
3. Danh sách "Lịch sắp tới" có tối đa 5 thẻ.
4. Bấm **Đặt phòng** chuyển sang màn Đặt phòng.
