import express from 'express';
import pool from '../db.js';

const router = express.Router();

function monthStart(date = new Date()) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

// Sync fee ledger from joining month to current month
router.post('/sync', async (_req, res) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [students] = await connection.query(`
      SELECT id, name, monthly_fee, joining_date
      FROM students
      WHERE active = 1
    `);

    const now = new Date();
    const currentMonth = monthStart(now);

    for (const student of students) {
      let month = monthStart(student.joining_date);

      while (month <= currentMonth) {
        const monthDate = monthKey(month);

        const [existing] = await connection.query(
          `SELECT id
           FROM fee_ledgers
           WHERE student_id = ? AND month = ?`,
          [student.id, monthDate]
        );

        if (!existing.length) {
          await connection.query(
            `INSERT INTO fee_ledgers
             (student_id, month, monthly_fee, paid_amount, due_amount, status)
             VALUES (?, ?, ?, 0, ?, 'due')`,
            [
              student.id,
              monthDate,
              Number(student.monthly_fee),
              Number(student.monthly_fee)
            ]
          );
        }

        month = new Date(
          month.getFullYear(),
          month.getMonth() + 1,
          1
        );
      }
    }

    // Recalculate payments against each student's ledger
    const [ledgers] = await connection.query(`
      SELECT id, student_id, month, monthly_fee
      FROM fee_ledgers
      ORDER BY student_id, month
    `);

    for (const ledger of ledgers) {
      const [payments] = await connection.query(
        `SELECT COALESCE(SUM(amount), 0) AS paid
         FROM payments
         WHERE student_id = ?
         AND payment_date >= ?
         AND payment_date < DATE_ADD(?, INTERVAL 1 MONTH)`,
        [
          ledger.student_id,
          ledger.month,
          ledger.month
        ]
      );

      const paid = Number(payments[0].paid || 0);
      const fee = Number(ledger.monthly_fee);
      const due = Math.max(fee - paid, 0);

      let status = 'due';

      if (paid >= fee) {
        status = 'paid';
      } else if (paid > 0) {
        status = 'partial';
      }

      await connection.query(
        `UPDATE fee_ledgers
         SET paid_amount = ?,
             due_amount = ?,
             status = ?
         WHERE id = ?`,
        [paid, due, status, ledger.id]
      );
    }

    await connection.commit();

    res.json({
      ok: true,
      message: 'Fee ledger synchronized'
    });
  } catch (e) {
    await connection.rollback();
    console.error(e);
    res.status(500).json({ message: e.message });
  } finally {
    connection.release();
  }
});

// Fee summary
router.get('/summary', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        fl.id,
        fl.student_id,
        fl.month,
        fl.monthly_fee,
        fl.paid_amount,
        fl.due_amount,
        fl.status,
        JSON_OBJECT(
          'id', s.id,
          'name', s.name,
          'className', s.class_name,
          'phone', s.phone,
          'guardian', s.guardian,
          'monthlyFee', s.monthly_fee,
          'joiningDate', s.joining_date
        ) AS studentInfo
      FROM fee_ledgers fl
      JOIN students s ON s.id = fl.student_id
      WHERE s.active = 1
      ORDER BY s.id, fl.month
    `);

    const ledgers = rows.map(row => ({
      id: row.id,
      month: row.month,
      monthlyFee: Number(row.monthly_fee),
      paidAmount: Number(row.paid_amount),
      dueAmount: Number(row.due_amount),
      status: row.status,
      student:
        typeof row.studentInfo === 'string'
          ? JSON.parse(row.studentInfo)
          : row.studentInfo
    }));

    const studentsMap = new Map();

    for (const ledger of ledgers) {
      const id = ledger.student.id;

      if (!studentsMap.has(id)) {
        studentsMap.set(id, {
          student: ledger.student,
          totalDue: 0,
          totalPaid: 0,
          ledgers: []
        });
      }

      const item = studentsMap.get(id);

      item.totalDue += ledger.dueAmount;
      item.totalPaid += ledger.paidAmount;
      item.ledgers.push(ledger);
    }

    const students = Array.from(studentsMap.values());

    const totalDue = students.reduce(
      (sum, x) => sum + x.totalDue,
      0
    );

    const totalPaid = students.reduce(
      (sum, x) => sum + x.totalPaid,
      0
    );

    const currentMonth = monthKey(new Date());

    const currentRows = ledgers.filter(
      x => monthKey(x.month) === currentMonth
    );

    const currentDue = currentRows.reduce(
      (sum, x) => sum + x.dueAmount,
      0
    );

    res.json({
      totalDue,
      totalPaid,
      currentDue,
      students
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
});

export default router;