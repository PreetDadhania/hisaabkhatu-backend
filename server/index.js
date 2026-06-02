const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: '../.env' });

const { connectDB, Worker, Attendance, Payment, ExtraIncome } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET       = process.env.JWT_SECRET       || 'secret_key_change_in_production';
const ADMIN_USERNAME   = process.env.ADMIN_USERNAME   || 'admin';
const ADMIN_PASSWORD   = process.env.ADMIN_PASSWORD   || 'admin123';

// ─── Helper: get YYYY-MM prefix for a month filter ──────
// date stored as "YYYY-MM-DD" string, so we filter by prefix "YYYY-MM"
const monthPrefix = (year, month) =>
  `${year}-${String(month).padStart(2, '0')}`;

// ─── Auth middleware ─────────────────────────────────────
const auth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ─── LOGIN ───────────────────────────────────────────────
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, username });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

// ─── WORKERS ─────────────────────────────────────────────
app.get('/api/workers', auth, async (req, res) => {
  try {
    const workers = await Worker.find().sort({ name: 1 });
    // Return with id field for frontend compatibility
    res.json(workers.map(w => ({ ...w.toObject(), id: w._id })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/workers', auth, async (req, res) => {
  try {
    const { name, phone, hourly_rate, status } = req.body;
    const w = await Worker.create({ name, phone: phone || null, hourly_rate, status: status || 'active' });
    res.json({ ...w.toObject(), id: w._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/workers/:id', auth, async (req, res) => {
  try {
    const { name, phone, hourly_rate, status } = req.body;
    const w = await Worker.findByIdAndUpdate(
      req.params.id,
      { name, phone: phone || null, hourly_rate, status },
      { new: true }
    );
    res.json({ ...w.toObject(), id: w._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/workers/:id', auth, async (req, res) => {
  try {
    await Worker.findByIdAndDelete(req.params.id);
    // Also delete all related data
    await Attendance.deleteMany({ worker_id: req.params.id });
    await Payment.deleteMany({ worker_id: req.params.id });
    await ExtraIncome.deleteMany({ worker_id: req.params.id });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── ATTENDANCE ──────────────────────────────────────────
app.get('/api/attendance', auth, async (req, res) => {
  try {
    const { worker_id, year, month } = req.query;
    const prefix = monthPrefix(year, month);
    const filter = { date: { $regex: `^${prefix}` } };
    if (worker_id) filter.worker_id = worker_id;
    const rows = await Attendance.find(filter).sort({ date: 1 });
    res.json(rows.map(r => ({ ...r.toObject(), id: r._id })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/attendance', auth, async (req, res) => {
  try {
    const { worker_id, date, hours } = req.body;
    const r = await Attendance.create({ worker_id, date, hours });
    res.json({ ...r.toObject(), id: r._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/attendance/:id', auth, async (req, res) => {
  try {
    const { date, hours } = req.body;
    const r = await Attendance.findByIdAndUpdate(req.params.id, { date, hours }, { new: true });
    res.json({ ...r.toObject(), id: r._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/attendance/:id', auth, async (req, res) => {
  try {
    await Attendance.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── PAYMENTS ────────────────────────────────────────────
app.get('/api/payments', auth, async (req, res) => {
  try {
    const { worker_id, year, month } = req.query;
    const prefix = monthPrefix(year, month);
    const filter = { date: { $regex: `^${prefix}` } };
    if (worker_id) filter.worker_id = worker_id;
    const rows = await Payment.find(filter).sort({ date: 1 });
    res.json(rows.map(r => ({ ...r.toObject(), id: r._id })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/payments', auth, async (req, res) => {
  try {
    const { worker_id, date, amount, note } = req.body;
    const r = await Payment.create({ worker_id, date, amount, note: note || null });
    res.json({ ...r.toObject(), id: r._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/payments/:id', auth, async (req, res) => {
  try {
    const { date, amount, note } = req.body;
    const r = await Payment.findByIdAndUpdate(req.params.id, { date, amount, note: note || null }, { new: true });
    res.json({ ...r.toObject(), id: r._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/payments/:id', auth, async (req, res) => {
  try {
    await Payment.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── EXTRA INCOME ────────────────────────────────────────
app.get('/api/extra-income', auth, async (req, res) => {
  try {
    const { worker_id, year, month } = req.query;
    const prefix = monthPrefix(year, month);
    const filter = { date: { $regex: `^${prefix}` } };
    if (worker_id) filter.worker_id = worker_id;
    const rows = await ExtraIncome.find(filter).sort({ date: 1 });
    res.json(rows.map(r => ({ ...r.toObject(), id: r._id })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/extra-income', auth, async (req, res) => {
  try {
    const { worker_id, date, description, hours, amount } = req.body;
    const r = await ExtraIncome.create({ worker_id, date, description, hours: hours || null, amount });
    res.json({ ...r.toObject(), id: r._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/extra-income/:id', auth, async (req, res) => {
  try {
    const { date, description, hours, amount } = req.body;
    const r = await ExtraIncome.findByIdAndUpdate(req.params.id, { date, description, hours: hours || null, amount }, { new: true });
    res.json({ ...r.toObject(), id: r._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/extra-income/:id', auth, async (req, res) => {
  try {
    await ExtraIncome.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── REPORT (single worker) ──────────────────────────────
app.get('/api/report', auth, async (req, res) => {
  try {
    const { worker_id, year, month } = req.query;
    const prefix = monthPrefix(year, month);
    const dateFilter = { date: { $regex: `^${prefix}` } };

    const [worker, attendance, payments, extra_income] = await Promise.all([
      Worker.findById(worker_id),
      Attendance.find({ worker_id, ...dateFilter }).sort({ date: 1 }),
      Payment.find({ worker_id, ...dateFilter }).sort({ date: 1 }),
      ExtraIncome.find({ worker_id, ...dateFilter }).sort({ date: 1 }),
    ]);

    const total_hours    = attendance.reduce((s, r) => s + r.hours, 0);
    const total_days     = new Set(attendance.map(r => r.date)).size;
    const base_earned    = Math.round(total_hours * worker.hourly_rate);
    const extra_earned   = Math.round(extra_income.reduce((s, r) => s + r.amount, 0));
    const total_earned   = Math.round(base_earned + extra_earned);
    const total_payments = Math.round(payments.reduce((s, r) => s + r.amount, 0));
    const net_payable    = Math.round(total_earned - total_payments);

    res.json({
      worker: { ...worker.toObject(), id: worker._id },
      attendance:   attendance.map(r => ({ ...r.toObject(), id: r._id })),
      payments:     payments.map(r => ({ ...r.toObject(), id: r._id })),
      extra_income: extra_income.map(r => ({ ...r.toObject(), id: r._id })),
      total_hours, total_days, base_earned, extra_earned,
      total_earned, total_payments, net_payable,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── MONTHLY SUMMARY (all workers) ───────────────────────
app.get('/api/monthly-summary', auth, async (req, res) => {
  try {
    const { year, month } = req.query;
    const prefix = monthPrefix(year, month);
    const dateFilter = { date: { $regex: `^${prefix}` } };

    const workers = await Worker.find().sort({ name: 1 });

    const summaries = await Promise.all(workers.map(async (w) => {
      const wid = w._id;
      const [attendance, payments, extra_income] = await Promise.all([
        Attendance.find({ worker_id: wid, ...dateFilter }),
        Payment.find({ worker_id: wid, ...dateFilter }),
        ExtraIncome.find({ worker_id: wid, ...dateFilter }),
      ]);

      const total_hours    = attendance.reduce((s, r) => s + r.hours, 0);
      const total_days     = new Set(attendance.map(r => r.date)).size;
      const base_earned    = Math.round(total_hours * w.hourly_rate);
      const extra_earned   = Math.round(extra_income.reduce((s, r) => s + r.amount, 0));
      const total_earned   = Math.round(base_earned + extra_earned);
      const total_payments = Math.round(payments.reduce((s, r) => s + r.amount, 0));
      const net_payable    = Math.round(total_earned - total_payments);

      return {
        ...w.toObject(), id: w._id,
        total_hours, total_days, base_earned, extra_earned,
        total_earned, total_payments, net_payable,
      };
    }));

    res.json(summaries);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── DELETE MONTH DATA ───────────────────────────────────
app.delete('/api/month-data', auth, async (req, res) => {
  try {
    const { year, month } = req.query;
    const prefix = monthPrefix(year, month);
    const dateFilter = { date: { $regex: `^${prefix}` } };
    await Promise.all([
      Attendance.deleteMany(dateFilter),
      Payment.deleteMany(dateFilter),
      ExtraIncome.deleteMany(dateFilter),
    ]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── Start ───────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
connectDB().then(() => {
  app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
});
