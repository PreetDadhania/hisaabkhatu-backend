const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });

// ─── Schemas ────────────────────────────────────────────

const workerSchema = new mongoose.Schema({
  name:        { type: String, required: true },
  phone:       { type: String, default: null },
  hourly_rate: { type: Number, required: true, default: 0 },
  status:      { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true });

const attendanceSchema = new mongoose.Schema({
  worker_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', required: true },
  date:      { type: String, required: true }, // stored as "YYYY-MM-DD"
  hours:     { type: Number, required: true },
}, { timestamps: true });

const paymentSchema = new mongoose.Schema({
  worker_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', required: true },
  date:      { type: String, required: true },
  amount:    { type: Number, required: true },
  note:      { type: String, default: null },
}, { timestamps: true });

const extraIncomeSchema = new mongoose.Schema({
  worker_id:   { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', required: true },
  date:        { type: String, required: true },
  description: { type: String, required: true },
  hours:       { type: Number, default: null },
  amount:      { type: Number, required: true },
}, { timestamps: true });

// ─── Models ─────────────────────────────────────────────
const Worker      = mongoose.model('Worker',      workerSchema);
const Attendance  = mongoose.model('Attendance',  attendanceSchema);
const Payment     = mongoose.model('Payment',     paymentSchema);
const ExtraIncome = mongoose.model('ExtraIncome', extraIncomeSchema);

// ─── Connect ─────────────────────────────────────────────
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ MongoDB Atlas connected successfully');
  } catch (err) {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  }
};

module.exports = { connectDB, Worker, Attendance, Payment, ExtraIncome };
