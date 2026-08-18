import express from 'express';
import pool from '../db.js';

const router = express.Router();

// Get all attendance records
router.get('/', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        a.id,
        a.student_id AS student,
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
      ORDER BY a.attendance_date DESC, a.id DESC
    `);

    const data = rows.map(row => ({
      ...row,
      student: typeof row.studentInfo === 'string'
        ? JSON.parse(row.studentInfo)
        : row.studentInfo
    }));

    data.forEach(row => delete row.studentInfo);

    res.json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
});

// Mark / update attendance
router.post('/', async (req, res) => {
  try {
    const {
      student,
      date,
      status,
      note = ''
    } = req.body;

    if (!student || !date || !status) {
      return res.status(400).json({
        message: 'Student, date and status are required'
      });
    }

    if (!['present', 'absent', 'leave'].includes(status)) {
      return res.status(400).json({
        message: 'Invalid attendance status'
      });
    }

    const [studentRows] = await pool.query(
      'SELECT id, name, class_name FROM students WHERE id = ?',
      [student]
    );

    if (!studentRows.length) {
      return res.status(404).json({
        message: 'Student not found'
      });
    }

    const [existing] = await pool.query(
      `SELECT id
       FROM attendance
       WHERE student_id = ? AND attendance_date = ?`,
      [student, date]
    );

    let attendanceId;

    if (existing.length) {
      await pool.query(
        `UPDATE attendance
         SET status = ?, note = ?
         WHERE id = ?`,
        [status, note, existing[0].id]
      );

      attendanceId = existing[0].id;
    } else {
      const [result] = await pool.query(
        `INSERT INTO attendance
         (student_id, attendance_date, status, note)
         VALUES (?, ?, ?, ?)`,
        [student, date, status, note]
      );

      attendanceId = result.insertId;
    }

    const s = studentRows[0];

    res.json({
      id: attendanceId,
      student: {
        id: s.id,
        name: s.name,
        className: s.class_name
      },
      date,
      status,
      note
    });
  } catch (e) {
    console.error(e);
    res.status(400).json({ message: e.message });
  }
});

export default router;