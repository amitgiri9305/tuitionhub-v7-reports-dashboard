import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import pool from '../db.js';

const router = Router();

router.use(auth);

// GET all active students
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        id,
        name,
        class_name AS className,
        phone,
        guardian,
        monthly_fee AS monthlyFee,
        joining_date AS joiningDate,
        active,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM students
      WHERE active = TRUE
      ORDER BY created_at DESC
    `);

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

// ADD student
router.post('/', async (req, res) => {
  try {
    const {
      name,
      className,
      phone,
      guardian,
      monthlyFee,
      joiningDate
    } = req.body;

    if (
      !name ||
      !className ||
      !phone ||
      monthlyFee === undefined ||
      !joiningDate
    ) {
      return res.status(400).json({
        message: 'Name, class, phone, monthly fee and joining date are required'
      });
    }

    const [result] = await pool.query(
      `
      INSERT INTO students
        (name, class_name, phone, guardian, monthly_fee, joining_date)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        name.trim(),
        className.trim(),
        phone.trim(),
        guardian?.trim() || null,
        Number(monthlyFee),
        joiningDate
      ]
    );

    const [rows] = await pool.query(
      `
      SELECT
        id,
        name,
        class_name AS className,
        phone,
        guardian,
        monthly_fee AS monthlyFee,
        joining_date AS joiningDate,
        active,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM students
      WHERE id = ?
      `,
      [result.insertId]
    );

    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: error.message });
  }
});

// EDIT student
router.put('/:id', async (req, res) => {
  try {
    const {
      name,
      className,
      phone,
      guardian,
      monthlyFee,
      joiningDate
    } = req.body;

    if (
      !name ||
      !className ||
      !phone ||
      monthlyFee === undefined ||
      !joiningDate
    ) {
      return res.status(400).json({
        message: 'Name, class, phone, monthly fee and joining date are required'
      });
    }

    const [result] = await pool.query(
      `
      UPDATE students
      SET
        name = ?,
        class_name = ?,
        phone = ?,
        guardian = ?,
        monthly_fee = ?,
        joining_date = ?
      WHERE id = ? AND active = TRUE
      `,
      [
        name.trim(),
        className.trim(),
        phone.trim(),
        guardian?.trim() || null,
        Number(monthlyFee),
        joiningDate,
        req.params.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Student not found'
      });
    }

    const [rows] = await pool.query(
      `
      SELECT
        id,
        name,
        class_name AS className,
        phone,
        guardian,
        monthly_fee AS monthlyFee,
        joining_date AS joiningDate,
        active,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM students
      WHERE id = ?
      `,
      [req.params.id]
    );

    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: error.message });
  }
});

// DELETE / deactivate student
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.query(
      `
      UPDATE students
      SET active = FALSE
      WHERE id = ? AND active = TRUE
      `,
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Student not found'
      });
    }

    res.json({
      message: 'Student deleted successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: error.message });
  }
});

export default router;