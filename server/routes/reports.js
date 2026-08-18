import { Router } from 'express';
import pool from '../db.js';
import { auth } from '../middleware/auth.js';

const router = Router();

router.use(auth);

router.get('/overview', async (_req, res) => {
  try {
    // Active students
    const [studentsRows] = await pool.query(`
      SELECT
        id,
        name,
        class_name AS className,
        monthly_fee AS monthlyFee
      FROM students
      WHERE active = 1
      ORDER BY id DESC
    `);

    const students = studentsRows.map(s => ({
      ...s,
      monthlyFee: Number(s.monthlyFee)
    }));

    // Payments
    const [paymentRows] = await pool.query(`
      SELECT
        p.id,
        p.student_id,
        p.amount,
        p.method,
        p.payment_date AS paymentDate,
        p.receipt_no AS receiptNo,
        p.note,
        JSON_OBJECT(
          'id', s.id,
          'name', s.name,
          'className', s.class_name
        ) AS studentInfo
      FROM payments p
      JOIN students s ON s.id = p.student_id
      ORDER BY p.payment_date DESC, p.id DESC
    `);

    const payments = paymentRows.map(p => ({
      id: p.id,
      student: typeof p.studentInfo === 'string'
        ? JSON.parse(p.studentInfo)
        : p.studentInfo,
      amount: Number(p.amount),
      method: p.method,
      paymentDate: p.paymentDate,
      receiptNo: p.receiptNo,
      note: p.note
    }));

    // Attendance
    const [attendanceRows] = await pool.query(`
      SELECT
        a.id,
        a.student_id,
        a.attendance_date AS date,
        a.status,
        a.note,
        JSON_OBJECT(
          'id', s.id,
          'name', s.name,
          'className', s.class_name
        ) AS studentInfo
      FROM attendance a
      JOIN students s ON s.id = a.student_id
    `);

    const attendance = attendanceRows.map(a => ({
      id: a.id,
      student: typeof a.studentInfo === 'string'
        ? JSON.parse(a.studentInfo)
        : a.studentInfo,
      date: a.date,
      status: a.status,
      note: a.note
    }));

    // Exams
    const [examRows] = await pool.query(`
      SELECT
        e.id,
        e.student_id,
        e.exam_name AS examName,
        e.subject,
        e.marks_obtained AS marksObtained,
        e.max_marks AS maxMarks,
        e.exam_date AS examDate,
        e.note,
        JSON_OBJECT(
          'id', s.id,
          'name', s.name,
          'className', s.class_name
        ) AS studentInfo
      FROM exams e
      JOIN students s ON s.id = e.student_id
    `);

    const exams = examRows.map(e => ({
      id: e.id,
      student: typeof e.studentInfo === 'string'
        ? JSON.parse(e.studentInfo)
        : e.studentInfo,
      examName: e.examName,
      subject: e.subject,
      marksObtained: Number(e.marksObtained),
      maxMarks: Number(e.maxMarks),
      examDate: e.examDate,
      note: e.note
    }));

    // Fee ledger
    const [ledgerRows] = await pool.query(`
      SELECT
        fl.id,
        fl.student_id,
        fl.month,
        fl.monthly_fee AS monthlyFee,
        fl.paid_amount AS paidAmount,
        fl.due_amount AS dueAmount,
        fl.status
      FROM fee_ledgers fl
      JOIN students s ON s.id = fl.student_id
      WHERE s.active = 1
    `);

    const ledgers = ledgerRows.map(l => ({
      id: l.id,
      studentId: l.student_id,
      month: l.month,
      monthlyFee: Number(l.monthlyFee),
      paidAmount: Number(l.paidAmount),
      dueAmount: Number(l.dueAmount),
      status: l.status
    }));

    // Last 6 months
    const months = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date();

      d.setDate(1);
      d.setMonth(d.getMonth() - i);

      const month =
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

      months.push(month);
    }

    const monthlyCollections = months.map(month => {
      const amount = payments
        .filter(p => {
          const d = new Date(p.paymentDate);

          const key =
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

          return key === month;
        })
        .reduce((sum, p) => sum + p.amount, 0);

      return {
        month,
        amount
      };
    });

    // Attendance report
    const attendanceByStudent = students.map(student => {
      const rows = attendance.filter(
        a => a.student?.id === student.id
      );

      const present = rows.filter(
        a => a.status === 'present'
      ).length;

      return {
        student,
        total: rows.length,
        present,
        percentage: rows.length
          ? Math.round((present / rows.length) * 100)
          : 0
      };
    });

    // Performance report
    const performance = students
      .map(student => {
        const rows = exams.filter(
          e => e.student?.id === student.id
        );

        if (!rows.length) {
          return null;
        }

        const percentage = Math.round(
          rows.reduce((sum, exam) => {
            if (!exam.maxMarks) return sum;

            return sum +
              (exam.marksObtained / exam.maxMarks) * 100;
          }, 0) / rows.length
        );

        return {
          student,
          exams: rows.length,
          percentage
        };
      })
      .filter(Boolean);

    // Totals
    const totalDue = ledgers.reduce(
      (sum, ledger) => sum + ledger.dueAmount,
      0
    );

    const totalCollected = payments.reduce(
      (sum, payment) => sum + payment.amount,
      0
    );

    res.json({
      students,
      payments,
      monthlyCollections,
      attendanceByStudent,
      performance,
      totalDue,
      totalCollected
    });

  } catch (e) {
    console.error('REPORT ERROR:', e);

    res.status(500).json({
      message: e.message
    });
  }
});

export default router;