import mongoose from 'mongoose';

const feeLedgerSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  month: { type: String, required: true }, // YYYY-MM
  amountDue: { type: Number, required: true, min: 0 },
  amountPaid: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

feeLedgerSchema.index({ student: 1, month: 1 }, { unique: true });

export default mongoose.model('FeeLedger', feeLedgerSchema);
