import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  receiptNo: { type: String, unique: true, sparse: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  amount: { type: Number, required: true, min: 1 },
  method: { type: String, enum: ['Cash', 'UPI', 'Bank Transfer'], default: 'Cash' },
  paymentDate: { type: Date, default: Date.now },
  note: { type: String, trim: true }
}, { timestamps: true });

export default mongoose.model('Payment', paymentSchema);
