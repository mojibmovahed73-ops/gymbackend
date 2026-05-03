const { Router } = require('express')
const bcrypt      = require('bcryptjs')
const jwt         = require('jsonwebtoken')
const prisma      = require('../config/prisma')
const { staffAuth } = require('../middleware/auth')

const router     = Router()
const JWT_SECRET  = process.env.JWT_SECRET
const JWT_EXPIRES = process.env.JWT_EXPIRES_IN ?? '7d'

// ── POST /api/auth/login ──────────────────────────────────────────────────────

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }

    const staff = await prisma.staff.findUnique({
      where: { email },
      include: { role: true },
    })

    if (!staff) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    if (!staff.isActive) {
      return res.status(403).json({ message: 'Account is deactivated' })
    }

    const valid = await bcrypt.compare(password, staff.passwordHash)
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const token = jwt.sign(
      { id: staff.id, email: staff.email, role: staff.role.name },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    )

    res.json({
      token,
      staff: {
        id:    staff.id,
        email: staff.email,
        firstName: staff.firstName,
        lastName:  staff.lastName,
        role:  staff.role.name,
      },
    })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/auth/me ──────────────────────────────────────────────────────────

router.get('/me', staffAuth, async (req, res, next) => {
  try {
    const staff = await prisma.staff.findUnique({
      where: { id: req.staff.id },
      select: {
        id: true, firstName: true, lastName: true,
        email: true, phone: true, isActive: true,
        createdAt: true, role: true,
      },
    })
    res.json({ data: staff })
  } catch (err) {
    next(err)
  }
})

module.exports = router