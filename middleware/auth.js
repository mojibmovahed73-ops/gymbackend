const jwt    = require('jsonwebtoken')
const prisma = require('../config/prisma')

const JWT_SECRET = process.env.JWT_SECRET

// ─── Verify JWT ───────────────────────────────────────────────────────────────

async function staffAuth(req, res, next) {
  try {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token provided' })
    }

    const token = header.split(' ')[1]
    const payload = jwt.verify(token, JWT_SECRET)

    // Always fetch fresh from DB — catches deactivated accounts
    const staff = await prisma.staff.findUnique({
      where: { id: payload.id },
      include: { role: true },
    })

    if (!staff)          return res.status(401).json({ message: 'Account not found'    })
    if (!staff.isActive) return res.status(403).json({ message: 'Account is deactivated' })

    req.staff = {
      id:    staff.id,
      email: staff.email,
      role:  staff.role.name,
    }

    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired' })
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Invalid token' })
    }
    next(err)
  }
}

// ─── Role-Based Permission Check ──────────────────────────────────────────────

const ROLE_PERMISSIONS = {
  admin: [
    // Full access to everything
    'SETTINGS_MANAGE',
    'STAFF_VIEW', 'STAFF_EDIT',
    'MEMBER_VIEW', 'MEMBER_EDIT',
    'TRAINER_VIEW', 'TRAINER_EDIT',
    'PLAN_MANAGE',
    'SUBSCRIPTION_VIEW', 'SUBSCRIPTION_EDIT',
    'ATTENDANCE_VIEW', 'ATTENDANCE_SUBMIT',
    'CLASS_MANAGE',
    'BOOKING_VIEW',
    'PT_VIEW', 'PT_MANAGE',
    'NUTRITION_VIEW',
    'MEASUREMENT_VIEW',
    'INVOICE_VIEW', 'INVOICE_EDIT',
    'PAYMENT_VIEW',
    'PAYROLL_VIEW',
    'SHOP_VIEW', 'SHOP_MANAGE',
    'EQUIPMENT_VIEW',
    'AUDIT_VIEW',
  ],

  manager: [
    'MEMBER_VIEW', 'MEMBER_EDIT',
    'TRAINER_VIEW', 'TRAINER_EDIT',
    'PLAN_MANAGE',
    'SUBSCRIPTION_VIEW', 'SUBSCRIPTION_EDIT',
    'ATTENDANCE_VIEW', 'ATTENDANCE_SUBMIT',
    'CLASS_MANAGE',
    'BOOKING_VIEW',
    'PT_VIEW', 'PT_MANAGE',
    'NUTRITION_VIEW',
    'MEASUREMENT_VIEW',
    'INVOICE_VIEW', 'INVOICE_EDIT',
    'PAYMENT_VIEW',
    'PAYROLL_VIEW',
    'SHOP_VIEW', 'SHOP_MANAGE',
    'EQUIPMENT_VIEW',
  ],

  receptionist: [
    'MEMBER_VIEW', 'MEMBER_EDIT',
    'ATTENDANCE_VIEW', 'ATTENDANCE_SUBMIT',
    'CLASS_MANAGE',
    'BOOKING_VIEW',
    'SUBSCRIPTION_VIEW',
    'INVOICE_VIEW',
    'PAYMENT_VIEW',
    'SHOP_VIEW',
  ],

  trainer: [
    'MEMBER_VIEW',
    'ATTENDANCE_VIEW',
    'PT_VIEW',
    'NUTRITION_VIEW',
    'MEASUREMENT_VIEW',
  ],
}

const PERMISSIONS = Object.fromEntries(
  [...new Set(Object.values(ROLE_PERMISSIONS).flat())].map((p) => [p, p])
)

/**
 * Middleware factory — checks if the logged-in staff has the required permission.
 * Always use after staffAuth.
 *
 * @param {string} permission - one of the PERMISSIONS constants
 *
 * @example
 * middleware: [staffAuth, requirePermission(PERMISSIONS.MEMBER_VIEW)]
 */
function requirePermission(permission) {
  return (req, res, next) => {
    const role = req.staff?.role
    if (!role) return res.status(401).json({ message: 'Unauthorized' })

    const allowed = ROLE_PERMISSIONS[role] ?? []
    if (!allowed.includes(permission)) {
      return res.status(403).json({
        message: `Your role (${role}) does not have permission: ${permission}`,
      })
    }

    next()
  }
}

module.exports = { staffAuth, requirePermission, PERMISSIONS }