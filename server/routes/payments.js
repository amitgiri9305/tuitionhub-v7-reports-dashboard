import express from 'express';
import pool from '../db.js';

const router = express.Router();

// Get all payments
router.get('/', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        p.id,
        p.student_id AS student,
        p.amount,
        p.method,
        p.payment_date AS paymentDate,
        p.receipt_no AS receiptNo,
        p.note,
        JSON_OBJECT(
          'id', s.id,
          'name', s.name,
          'className', s.class_name,
          'phone', s.phone,
          'guardian', s.guardian
        ) AS studentInfo
      FROM payments p
      JOIN students s ON s.id = p.student_id
      ORDER BY p.payment_date DESC, p.id DESC
    `);

    const payments = rows.map(p => ({
      ...p,
      student: typeof p.studentInfo === 'string'
        ? JSON.parse(p.studentInfo)
        : p.studentInfo
    }));

    payments.forEach(p => delete p.studentInfo);

    res.json(payments);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
});

// Add payment
router.post('/', async (req, res) => {
  try {
    const {
      student,
      amount,
      method = 'Cash',
      paymentDate,
      note = ''
    } = req.body;

    if (!student || !amount) {
      return res.status(400).json({
        message: 'Student and amount are required'
      });
    }

    const [studentRows] = await pool.query(
      'SELECT id, name, class_name, phone, guardian FROM students WHERE id = ?',
      [student]
    );

    if (!studentRows.length) {
      return res.status(404).json({
        message: 'Student not found'
      });
    }

    const receiptNo = `RCP-${Date.now().toString().slice(-8)}`;

    const [result] = await pool.query(
      `INSERT INTO payments
       (student_id, amount, method, payment_date, receipt_no, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        student,
        Number(amount),
        method,
        paymentDate || new Date(),
        receiptNo,
        note
      ]
    );

    const s = studentRows[0];

    res.status(201).json({
      id: result.insertId,
      student: {
        id: s.id,
        name: s.name,
        className: s.class_name,
        phone: s.phone,
        guardian: s.guardian
      },
      amount: Number(amount),
      method,
      paymentDate: paymentDate || new Date(),
      receiptNo,
      note
    });
  } catch (e) {
    console.error(e);
    res.status(400).json({ message: e.message });
  }
});

// Get payment receipt
router.get('/:id/receipt', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        p.id,
        p.amount,
        p.method,
        p.payment_date AS paymentDate,
        p.receipt_no AS receiptNo,
        p.note,
        JSON_OBJECT(
          'id', s.id,
          'name', s.name,
          'className', s.class_name,
          'phone', s.phone,
          'guardian', s.guardian
        ) AS studentInfo
      FROM payments p
      JOIN students s ON s.id = p.student_id
      WHERE p.id = ?
    `, [req.params.id]);

    if (!rows.length) {
      return res.status(404).json({
        message: 'Payment not found'
      });
    }

    const payment = rows[0];

    res.json({
      ...payment,
      student: typeof payment.studentInfo === 'string'
        ? JSON.parse(payment.studentInfo)
        : payment.studentInfo
    });
  } catch (e) {
    console.error(e);
    res.status(400).json({ message: e.message });
  }
});

export default router;