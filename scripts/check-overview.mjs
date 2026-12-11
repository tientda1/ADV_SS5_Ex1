const BASE = 'http://localhost:5191';

let failures = 0;
const pass = (message) => console.log(`PASS  ${message}`);
const fail = (message) => {
  failures += 1;
  console.error(`FAIL  ${message}`);
};
const check = (condition, message) => (condition ? pass(message) : fail(message));

const api = async (path, options) => {
  const response = await fetch(`${BASE}${path}`, options);
  const body = await response.json().catch(() => ({}));
  return {status: response.status, body};
};

const addDays = (isoDate, days) => {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const minutes = (time) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

const overlaps = (left, right) => left.start < right.end && left.end > right.start;

const freeSlot = (bookings, date, roomId) => {
  for (let start = 8 * 60; start + 30 <= 17 * 60; start += 30) {
    const candidate = {start, end: start + 30};
    const clash = bookings.some(
      (booking) =>
        booking.date === date &&
        booking.roomId === roomId &&
        overlaps(candidate, {start: minutes(booking.startTime), end: minutes(booking.endTime)}),
    );
    if (!clash) {
      const format = (value) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
      return {startTime: format(candidate.start), endTime: format(candidate.end), countedMinutes: 30};
    }
  }
  return null;
};

try {
  const baseline = await api('/api/overview');
  check(baseline.status === 200, 'GET /api/overview trả 200');
  check(baseline.body.asOf && baseline.body.window?.from === baseline.body.asOf, 'window.from bằng asOf');
  check(baseline.body.window?.to === addDays(baseline.body.asOf, 6), 'window.to bằng asOf + 6 ngày');
  check(baseline.body.window?.days === 7, 'window.days bằng 7');
  check(baseline.body.rooms?.total > 0, 'rooms.total lớn hơn 0');
  check(
    baseline.body.totals?.capacityMinutes === baseline.body.rooms.total * 540 * 7,
    'capacityMinutes bằng số phòng × 540 × 7',
  );
  const expectedRate =
    baseline.body.totals.capacityMinutes === 0
      ? 0
      : Math.round((baseline.body.totals.bookedMinutes / baseline.body.totals.capacityMinutes) * 1000) / 10;
  check(baseline.body.totals?.occupancyRate === expectedRate, 'occupancyRate đúng công thức và làm tròn 1 chữ số');
  check(Array.isArray(baseline.body.upcoming), 'upcoming là mảng');
  check(baseline.body.upcoming.length <= 5, 'upcoming tối đa 5 dòng');
  const sorted = [...baseline.body.upcoming].sort(
    (left, right) => left.date.localeCompare(right.date) || left.startTime.localeCompare(right.startTime),
  );
  check(
    JSON.stringify(sorted) === JSON.stringify(baseline.body.upcoming),
    'upcoming sắp xếp theo ngày rồi giờ',
  );
  check(
    baseline.body.upcoming.every((booking) => booking.date >= baseline.body.asOf),
    'upcoming không có lịch trong quá khứ',
  );

  const rooms = await api('/api/rooms');
  const activeBookings = await api('/api/bookings');
  let slot = null;
  let chosenDate = null;
  let chosenRoom = null;
  for (let offset = 0; offset < 7 && !slot; offset += 1) {
    chosenDate = addDays(baseline.body.asOf, offset);
    for (const room of rooms.body) {
      slot = freeSlot(activeBookings.body, chosenDate, room.id);
      if (slot) {
        chosenRoom = room;
        break;
      }
    }
  }
  if (!slot) {
    chosenDate = baseline.body.asOf;
    chosenRoom = rooms.body[0];
    slot = {startTime: '07:00', endTime: '07:30', countedMinutes: 0};
    pass('Không còn chỗ trống trong giờ mở cửa; dùng khung 07:00–07:30 để kiểm tra số lịch');
  }

  const title = `Kiểm tra tổng quan ${Date.now()}`;
  const created = await api('/api/bookings', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({
      roomId: chosenRoom.id,
      owner: 'Kiểm thử',
      title,
      date: chosenDate,
      startTime: slot.startTime,
      endTime: slot.endTime,
    }),
  });
  check(created.status === 201, `POST /api/bookings tạo được lịch kiểm thử (${chosenDate} ${slot.startTime}–${slot.endTime})`);

  const afterCreate = await api('/api/overview');
  check(
    afterCreate.body.totals.bookings === baseline.body.totals.bookings + 1,
    'Số lịch tăng đúng 1 sau khi tạo lịch còn hiệu lực',
  );
  check(
    afterCreate.body.totals.bookedMinutes === baseline.body.totals.bookedMinutes + slot.countedMinutes,
    `Số phút đã đặt tăng đúng ${slot.countedMinutes} phút`,
  );

  const allBookings = await api('/api/bookings');
  const createdBooking = allBookings.body.find((booking) => booking.title === title);
  check(Boolean(createdBooking), 'Tìm thấy lịch kiểm thử trong danh sách lịch còn hiệu lực');

  if (createdBooking) {
    const cancelled = await api(`/api/bookings/${createdBooking.id}/cancel`, {method: 'PATCH'});
    check(cancelled.status === 200, 'Hủy được lịch kiểm thử');
  }

  const afterCancel = await api('/api/overview');
  check(
    afterCancel.body.totals.bookings === baseline.body.totals.bookings,
    'Số lịch quay về ban đầu sau khi hủy',
  );
  check(
    afterCancel.body.totals.bookedMinutes === baseline.body.totals.bookedMinutes,
    'Số phút quay về ban đầu sau khi hủy',
  );
  check(
    afterCancel.body.upcoming.every((booking) => booking.title !== title),
    'Lịch đã hủy không xuất hiện trong upcoming',
  );
} catch (error) {
  fail(`Không chạy được kiểm tra: ${error.message}`);
  console.error('Gợi ý: chạy "npm run server" ở cửa sổ khác trước.');
}

if (failures > 0) {
  console.error(`\n${failures} kiểm tra thất bại.`);
  process.exitCode = 1;
} else {
  console.log('\nTất cả kiểm tra đều đạt.');
}
