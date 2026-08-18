import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import pool from '../db.js';
import { auth } from '../middleware/auth.js';

const router = Router();

// Create first admin
router.post('/setup', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({
        message: 'Name, email and a password of at least 6 characters are required'
      });
    }

    const [existing] = await pool.query(
      'SELECT id FROM users LIMIT 1'
    );

    if (existing.length > 0) {
      return res.status(409).json({
        message: 'Admin already exists. Use login.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await pool.query(
      `
      INSERT INTO users (name, email, password_hash, role)
      VALUES (?, ?, ?, 'admin')
      `,
      [name.trim(), email.trim().toLowerCase(), passwordHash]
    );

    res.status(201).json({
      message: 'Admin created',
      id: result.insertId,
      email: email.trim().toLowerCase()
    });

  } catch (error) {
    console.error(error);
    res.status(400).json({
      message: error.message
    });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required'
      });
    }

    const [rows] = await pool.query(
      `
      SELECT id, name, email, password_hash, role, active
      FROM users
      WHERE email = ?
      LIMIT 1
      `,
      [email.trim().toLowerCase()]
    );

    const user = rows[0];

    if (!user || !user.active) {
      return res.status(401).json({
        message: 'Incorrect email or password'
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      return res.status(401).json({
        message: 'Incorrect email or password'
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '8h'
      }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: error.message
    });
  }
});

// Current logged-in user
router.get('/me', auth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
      SELECT id, name, email, role, active
      FROM users
      WHERE id = ?
      LIMIT 1
      `,
      [req.user.id]
    );

    const user = rows[0];

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    res.json(user);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: error.message
    });
  }
});

export default router;