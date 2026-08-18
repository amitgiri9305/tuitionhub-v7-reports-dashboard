import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  className: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  guardian: { type: String, trim: true },
  monthlyFee: { type: Number, required: true, min: 0 },
  joiningDate: { type: Date, required: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('Student', studentSchema);
