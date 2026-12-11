import {useEffect, useState} from 'react';
import {formatDate} from './MyBookings.jsx';

function formatDuration(totalMinutes) {
  const minutes = Math.max(0, Math.round(totalMinutes));
  if (minutes < 60) {
    return `${minutes} phút`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}

function formatRate(rate) {
  return `${Number(rate).toFixed(1).replace('.', ',')}%`;
}

export default function Overview({onBookRoom}) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetch('/api/overview')
      .then((response) => {
        if (!response.ok) throw new Error('Không tải được tổng quan');
        return response.json();
      })
      .then((data) => {
        if (active) {
          setOverview(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError('Không tải được tổng quan');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  if (loading) {
    return <p className="status-text">Đang tải tổng quan...</p>;
  }

  if (error || !overview) {
    return (
      <div className="overview-error">
        <p className="error-text">Không tải được tổng quan</p>
        <button type="button" className="btn-secondary" onClick={() => setReloadToken((value) => value + 1)}>
          Thử lại
        </button>
      </div>
    );
  }

  const {window: range, rooms, totals, busiestRoom, upcoming} = overview;
  const stats = [
    {label: 'Phòng họp', value: String(rooms.total), hint: 'đang hoạt động'},
    {label: 'Lịch 7 ngày tới', value: String(totals.bookings), hint: 'không tính lịch đã hủy'},
    {
      label: 'Giờ đã đặt',
      value: formatDuration(totals.bookedMinutes),
      hint: `trong giờ ${range.openTime}–${range.closeTime}`,
    },
    {label: 'Tỷ lệ lấp đầy', value: formatRate(totals.occupancyRate), hint: 'trên 7 ngày'},
  ];

  return (
    <section className="overview" aria-label="Tổng quan">
      <p className="overview-subtitle">
        {range.days} ngày tới · {formatDate(range.from)} – {formatDate(range.to)}
      </p>

      <div className="stat-grid">
        {stats.map((stat) => (
          <article key={stat.label} className="stat-card">
            <p className="stat-label">{stat.label}</p>
            <p className="stat-value">{stat.value}</p>
            <p className="stat-hint">{stat.hint}</p>
          </article>
        ))}
      </div>

      {busiestRoom && (
        <p className="overview-highlight">
          Phòng được đặt nhiều nhất 7 ngày tới: {busiestRoom.name} ({formatDuration(busiestRoom.bookedMinutes)}).
        </p>
      )}

      <section className="upcoming" aria-label="Lịch sắp tới">
        <div className="upcoming-header">
          <h2 className="upcoming-title">Lịch sắp tới</h2>
          <button type="button" className="btn-primary" onClick={onBookRoom}>
            Đặt phòng
          </button>
        </div>
        {upcoming.length === 0 ? (
          <div className="empty-state">
            <p>Chưa có lịch nào sắp tới.</p>
          </div>
        ) : (
          <div className="upcoming-list">
            {upcoming.map((booking) => (
              <article key={booking.id} className="upcoming-card">
                <h3 className="upcoming-card-title">{booking.title}</h3>
                <p className="upcoming-card-meta">{booking.roomName}</p>
                <p className="upcoming-card-meta">{booking.owner}</p>
                <p className="upcoming-card-meta">
                  {formatDate(booking.date)} · {booking.startTime}–{booking.endTime}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
