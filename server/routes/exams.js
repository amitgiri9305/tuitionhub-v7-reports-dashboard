import express from 'express';
import pool from '../db.js';

const router = express.Router();

// Get all exam results
router.get('/', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        e.id,
        e.student_id AS student,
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
      ORDER BY e.exam_date DESC, e.id DESC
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

// Add exam result
router.post('/', async (req, res) => {
  try {
    const {
      student,
      examName,
      subject,
      marksObtained,
      maxMarks,
      examDate,
      note = ''
    } = req.body;

    if (
      !student ||
      !examName ||
      !subject ||
      marksObtained === undefined ||
      maxMarks === undefined
    ) {
      return res.status(400).json({
        message: 'Student, exam name, subject and marks are required'
      });
    }

    if (Number(marksObtained) < 0 || Number(maxMarks) <= 0) {
      return res.status(400).json({
        message: 'Invalid marks'
      });
    }

    if (Number(marksObtained) > Number(maxMarks)) {
      return res.status(400).json({
        message: 'Marks obtained cannot exceed maximum marks'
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

    const [result] = await pool.query(
      `INSERT INTO exams
       (student_id, exam_name, subject, marks_obtained, max_marks, exam_date, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        student,
        examName,
        subject,
        Number(marksObtained),
        Number(maxMarks),
        examDate || null,
        note
      ]
    );

    const s = studentRows[0];

    res.status(201).json({
      id: result.insertId,
      student: {
        id: s.id,
        name: s.name,
        className: s.class_name
      },
      examName,
      subject,
      marksObtained: Number(marksObtained),
      maxMarks: Number(maxMarks),
      examDate: examDate || null,
      note
    });
  } catch (e) {
    console.error(e);
    res.status(400).json({ message: e.message });
  }
});

export default router;