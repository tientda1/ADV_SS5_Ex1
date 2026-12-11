import {createServer} from 'node:http';
import {db} from './db.js';

const send = (response, status, body) => {
  response.writeHead(status, {'content-type': 'application/json; charset=utf-8'});
  response.end(JSON.stringify(body));
};

const readJson = async (request) => {
  let raw = '';
  for await (const chunk of request) raw += chunk;
  return JSON.parse(raw);
};

const BOOKING_SELECT = `
  SELECT b.id, b.room_id AS roomId, r.name AS roomName, b.owner, b.title,
         b.date, b.start_time AS startTime, b.end_time AS endTime
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
`;

const OPEN_TIME = '08:00';
const CLOSE_TIME = '17:00';
const WINDOW_DAYS = 7;

const toMinutes = (time) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

const OPEN_MINUTES = toMinutes(OPEN_TIME);
const CLOSE_MINUTES = toMinutes(CLOSE_TIME);
const OPEN_MINUTES_PER_DAY = CLOSE_MINUTES - OPEN_MINUTES;

const pad = (value) => String(value).padStart(2, '0');

const toIsoDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const todayIsoDate = () => toIsoDate(new Date());

// Tách chuỗi YYYY-MM-DD rồi dựng Date theo giờ máy để tránh lệch múi giờ.
const addDays = (isoDate, days) => {
  const [year, month, day] = isoDate.split('-').map(Number);
  return toIsoDate(new Date(year, month - 1, day + days));
};

// Chỉ tính phần giao với giờ mở cửa 08:00–17:00.
const bookedMinutesInOpenHours = (startTime, endTime) => {
  const start = Math.max(toMinutes(startTime), OPEN_MINUTES);
  const end = Math.min(toMinutes(endTime), CLOSE_MINUTES);
  return Math.max(0, end - start);
};

const buildOverview = () => {
  const asOf = todayIsoDate();
  const to = addDays(asOf, WINDOW_DAYS - 1);
  const roomsTotal = db.prepare('SELECT COUNT(*) AS total FROM rooms').get().total;
  const windowBookings = db
    .prepare(`${BOOKING_SELECT} WHERE b.cancelled_at IS NULL AND b.date >= ? AND b.date <= ?`)
    .all(asOf, to);

  let bookedMinutes = 0;
  const minutesByRoom = new Map();
  windowBookings.forEach((booking) => {
    const minutes = bookedMinutesInOpenHours(booking.startTime, booking.endTime);
    bookedMinutes += minutes;
    const room = minutesByRoom.get(booking.roomId) || {id: booking.roomId, name: booking.roomName, bookedMinutes: 0};
    room.bookedMinutes += minutes;
    minutesByRoom.set(booking.roomId, room);
  });

  const capacityMinutes = roomsTotal * OPEN_MINUTES_PER_DAY * WINDOW_DAYS;
  const occupancyRate = capacityMinutes === 0 ? 0 : Math.round((bookedMinutes / capacityMinutes) * 1000) / 10;

  let busiestRoom = null;
  if (bookedMinutes > 0) {
    minutesByRoom.forEach((room) => {
      if (
        !busiestRoom ||
        room.bookedMinutes > busiestRoom.bookedMinutes ||
        (room.bookedMinutes === busiestRoom.bookedMinutes && room.name.localeCompare(busiestRoom.name, 'vi') < 0)
      ) {
        busiestRoom = {id: room.id, name: room.name, bookedMinutes: room.bookedMinutes};
      }
    });
  }

  const upcoming = db
    .prepare(
      `${BOOKING_SELECT} WHERE b.cancelled_at IS NULL AND b.date >= ? ORDER BY b.date ASC, b.start_time ASC, b.id ASC LIMIT 5`,
    )
    .all(asOf);

  return {
    asOf,
    window: {from: asOf, to, days: WINDOW_DAYS, openTime: OPEN_TIME, closeTime: CLOSE_TIME},
    rooms: {total: roomsTotal},
    totals: {bookings: windowBookings.length, bookedMinutes, capacityMinutes, occupancyRate},
    busiestRoom,
    upcoming,
  };
};

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (request.method === 'GET' && url.pathname === '/api/rooms') {
    return send(response, 200, db.prepare('SELECT * FROM rooms').all());
  }
  if (request.method === 'GET' && url.pathname === '/api/bookings') {
    const owner = url.searchParams.get('owner');
    const baseQuery = `${BOOKING_SELECT} WHERE b.cancelled_at IS NULL`;
    const rows = owner
      ? db.prepare(`${baseQuery} AND b.owner = ? ORDER BY b.date ASC, b.start_time ASC`).all(owner)
      : db.prepare(`${baseQuery} ORDER BY b.date ASC, b.start_time ASC`).all();
    return send(response, 200, rows);
  }
  if (request.method === 'GET' && url.pathname === '/api/overview') {
    try {
      return send(response, 200, buildOverview());
    } catch {
      return send(response, 500, {error: 'Không tải được tổng quan'});
    }
  }
  if (request.method === 'POST' && url.pathname === '/api/bookings') {
    let body;
    try {
      body = await readJson(request);
    } catch {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const {roomId, owner, title, date, startTime, endTime} = body || {};
    if (!roomId || !owner || !title || !date || !startTime || !endTime || endTime <= startTime) {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const clash = db
      .prepare('SELECT id FROM bookings WHERE room_id = ? AND date = ? AND cancelled_at IS NULL AND start_time < ? AND end_time > ?')
      .get(roomId, date, endTime, startTime);
    if (clash) return send(response, 409, {error: 'Phòng đã có người đặt trong giờ này'});
    db.prepare('INSERT INTO bookings (room_id, owner, title, date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?)').run(
      roomId, owner, title, date, startTime, endTime,
    );
    return send(response, 201, {ok: true});
  }
  const cancelMatch = url.pathname.match(/^\/api\/bookings\/(\d+)\/cancel$/);
  if (request.method === 'PATCH' && cancelMatch) {
    const id = Number(cancelMatch[1]);
    const result = db
      .prepare('UPDATE bookings SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL')
      .run(new Date().toISOString(), id);
    if (result.changes === 0) {
      return send(response, 404, {error: 'Không tìm thấy'});
    }
    return send(response, 200, {ok: true});
  }
  const rescheduleMatch = url.pathname.match(/^\/api\/bookings\/(\d+)\/reschedule$/);
  if (request.method === 'PATCH' && rescheduleMatch) {
    const id = Number(rescheduleMatch[1]);
    let body;
    try {
      body = await readJson(request);
    } catch {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const {startTime, endTime} = body || {};
    if (!startTime || !endTime || endTime <= startTime) {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const existing = db
      .prepare('SELECT id, room_id, owner, title, date FROM bookings WHERE id = ? AND cancelled_at IS NULL')
      .get(id);
    if (!existing) {
      return send(response, 404, {error: 'Không tìm thấy'});
    }
    const clash = db
      .prepare('SELECT id FROM bookings WHERE room_id = ? AND date = ? AND cancelled_at IS NULL AND id != ? AND start_time < ? AND end_time > ?')
      .get(existing.room_id, existing.date, id, endTime, startTime);
    if (clash) {
      return send(response, 409, {error: 'Phòng đã có người đặt trong giờ này'});
    }
    let newId;
    db.exec('BEGIN');
    try {
      const updated = db
        .prepare('UPDATE bookings SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL')
        .run(new Date().toISOString(), id);
      if (updated.changes === 0) {
        db.exec('ROLLBACK');
        return send(response, 404, {error: 'Không tìm thấy'});
      }
      const inserted = db
        .prepare('INSERT INTO bookings (room_id, owner, title, date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?)')
        .run(existing.room_id, existing.owner, existing.title, existing.date, startTime, endTime);
      newId = Number(inserted.lastInsertRowid);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    const booking = db.prepare(`${BOOKING_SELECT} WHERE b.id = ?`).get(newId);
    return send(response, 200, {ok: true, booking});
  }
  return send(response, 404, {error: 'Không tìm thấy'});
}).listen(5191, () => console.log('API: http://localhost:5191'));
