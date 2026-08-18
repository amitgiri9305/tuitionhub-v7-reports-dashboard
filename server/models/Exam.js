import mongoose from 'mongoose';

const examSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  examName: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
  marksObtained: { type: Number, required: true, min: 0 },
  maxMarks: { type: Number, required: true, min: 1 },
  examDate: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model('Exam', examSchema);
