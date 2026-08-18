import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import authRoutes from './routes/auth.js';
import students from './routes/students.js';
import payments from './routes/payments.js';
import exams from './routes/exams.js';
import attendance from './routes/attendance.js';
import fees from './routes/fees.js';
import reports from './routes/reports.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'TuitionHub',
    database: 'MySQL'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/students', students);
app.use('/api/payments', payments);
app.use('/api/exams', exams);
app.use('/api/attendance', attendance);
app.use('/api/fees', fees);
app.use('/api/reports', reports);

const port = process.env.PORT || 5000;

app.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});