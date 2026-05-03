/**
 * routeConfig.js
 *
 * All API resources for the Gym Management System.
 * The factory reads this and mounts routes automatically onto the Express app.
 *
 * Config fields:
 *   model        {string}     Prisma model name (camelCase, e.g. 'member')
 *   basePath     {string}     URL prefix (e.g. '/api/members')
 *   routes       {string[]}   Which actions to enable: 'getAll','getById','post','patch','put','delete'
 *   middleware   {function[]} Express middleware applied to all routes in this resource
 *   searchFields {string[]}   Fields included in ?search= queries
 *   include      {object}     Prisma include — relations to eager-load
 *   orderBy      {object}     Default sort order override
 *   hooks        {object}     beforeGetAll, beforeGetById, beforeCreate, afterCreate,
 *                             beforeUpdate, afterUpdate, beforeDelete, afterDelete
 */

// const { staffAuth, requirePermission } = require('../middlewares/auth.middleware')
// const { PERMISSIONS } = require('../config/permissions')

/** @type {import('../factory/routeFactory').ResourceConfig[]} */
const routeConfig = [

  // ── 1. CORE / AUTH ────────────────────────────────────────────────────────

  {
    model: 'role',
    basePath: '/api/roles',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SETTINGS_MANAGE)],
    searchFields: ['name'],
  },

  {
    model: 'staff',
    basePath: '/api/staff',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.STAFF_VIEW)],
    searchFields: ['firstName', 'lastName', 'email', 'phone'],
    include: { role: true },
    hooks: {
      beforeCreate: async (req, res, body) => {
        // Hash password before saving — never store plain text
        if (body.passwordHash) {
          const bcrypt = require('bcryptjs')
          body.passwordHash = await bcrypt.hash(body.passwordHash, 12)
        }
        return body
      },
      beforeUpdate: async (req, res, body) => {
        // Allow password change via patch — re-hash if provided
        if (body.passwordHash) {
          const bcrypt = require('bcryptjs')
          body.passwordHash = await bcrypt.hash(body.passwordHash, 12)
        }
        return body
      },
      afterCreate: async (req, res, data) => {
        console.log(`[staff] Created: ${data.email}`)
      },
    },
  },

  {
    model: 'setting',
    basePath: '/api/settings',
    routes: ['getAll', 'getById', 'patch'],  // no create/delete — seeded at boot
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SETTINGS_MANAGE)],
    searchFields: ['key'],
  },

  // ── 2. AUDIT LOGS ─────────────────────────────────────────────────────────

  {
    model: 'auditLog',
    basePath: '/api/audit-logs',
    routes: ['getAll', 'getById'],   // read-only — never create/edit/delete via API
    // middleware: [staffAuth, requirePermission(PERMISSIONS.AUDIT_VIEW)],
    searchFields: ['action', 'tableName'],
    include: {
      staff: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  },

  // ── 3. MEMBERS ────────────────────────────────────────────────────────────

  {
    model: 'member',
    basePath: '/api/members',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.MEMBER_VIEW)],
    searchFields: ['firstName', 'lastName', 'email', 'phone'],
    include: {
      emergencyContacts: true,
      subscriptions: { include: { plan: true } },
    },
    hooks: {
      afterCreate: async (req, res, data) => {
        console.log(`[member] Registered: ${data.firstName} ${data.lastName ?? ''}`)
      },
    },
  },

  {
    model: 'emergencyContact',
    basePath: '/api/emergency-contacts',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.MEMBER_EDIT)],
    include: {
      member: { select: { id: true, firstName: true, lastName: true } },
    },
  },

  // ── 4. TRAINERS ───────────────────────────────────────────────────────────

  {
    model: 'trainer',
    basePath: '/api/trainers',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.TRAINER_VIEW)],
    searchFields: ['firstName', 'lastName', 'email', 'phone'],
    include: {
      specializations: { include: { specialization: true } },
    },
    hooks: {
      afterCreate: async (req, res, data) => {
        console.log(`[trainer] Added: ${data.firstName} ${data.lastName ?? ''}`)
      },
    },
  },

  {
    model: 'specialization',
    basePath: '/api/specializations',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SETTINGS_MANAGE)],
    searchFields: ['name'],
  },

  {
    model: 'trainerSpecialization',
    basePath: '/api/trainer-specializations',
    routes: ['getAll', 'getById', 'post', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.TRAINER_EDIT)],
    include: {
      trainer: { select: { id: true, firstName: true, lastName: true } },
      specialization: true,
    },
  },

  // ── 5. MEMBERSHIP PLANS & SUBSCRIPTIONS ──────────────────────────────────

  {
    model: 'plan',
    basePath: '/api/plans',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.PLAN_MANAGE)],
    searchFields: ['name'],
  },

  {
    model: 'subscription',
    basePath: '/api/subscriptions',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SUBSCRIPTION_VIEW)],
    searchFields: ['status'],
    include: {
      member: { select: { id: true, firstName: true, lastName: true, email: true } },
      plan: true,
    },
    hooks: {
      afterCreate: async (req, res, data) => {
        // Optionally auto-create a pending invoice here
        console.log(`[subscription] Created for memberId: ${data.memberId}`)
      },
    },
  },

  // ── 6. ATTENDANCE / CHECK-IN ──────────────────────────────────────────────

  {
    model: 'attendance',
    basePath: '/api/attendance',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.ATTENDANCE_VIEW)],
    include: {
      member: { select: { id: true, firstName: true, lastName: true } },
      staff:  { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { checkedInAt: 'desc' },
  },

  // ── 7. CLASSES ────────────────────────────────────────────────────────────

  {
    model: 'classType',
    basePath: '/api/class-types',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.CLASS_MANAGE)],
    searchFields: ['name'],
  },

  {
    model: 'room',
    basePath: '/api/rooms',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SETTINGS_MANAGE)],
    searchFields: ['name'],
  },

  {
    model: 'class',
    basePath: '/api/classes',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.CLASS_MANAGE)],
    searchFields: ['name'],
    include: {
      classType: true,
      trainer: { select: { id: true, firstName: true, lastName: true } },
      schedules: true,
    },
  },

  {
    model: 'classSchedule',
    basePath: '/api/class-schedules',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.CLASS_MANAGE)],
    include: {
      class: { include: { classType: true } },
      room: true,
    },
    orderBy: { startTime: 'asc' },
  },

  {
    model: 'classBooking',
    basePath: '/api/class-bookings',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.BOOKING_VIEW)],
    include: {
      schedule: { include: { class: true, room: true } },
      member: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { bookedAt: 'desc' },
    hooks: {
      afterCreate: async (req, res, data) => {
        console.log(`[classBooking] Member ${data.memberId} booked schedule ${data.scheduleId}`)
      },
    },
  },

  // ── 8. PERSONAL TRAINING ──────────────────────────────────────────────────

  {
    model: 'ptPackage',
    basePath: '/api/pt-packages',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.PT_MANAGE)],
    searchFields: ['name'],
  },

  {
    model: 'ptEnrollment',
    basePath: '/api/pt-enrollments',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.PT_VIEW)],
    include: {
      member:  { select: { id: true, firstName: true, lastName: true } },
      trainer: { select: { id: true, firstName: true, lastName: true } },
      package: true,
      sessions: true,
    },
    hooks: {
      beforeCreate: async (req, res, body) => {
        // Auto-populate sessionsRemaining from the package if not provided
        if (!body.sessionsRemaining && body.packageId) {
          const prisma = require('../config/prisma')
          const pkg = await prisma.ptPackage.findUnique({ where: { id: body.packageId } })
          if (pkg) body.sessionsRemaining = pkg.sessionCount
        }
        return body
      },
      afterCreate: async (req, res, data) => {
        console.log(`[ptEnrollment] Member ${data.memberId} enrolled with trainer ${data.trainerId}`)
      },
    },
  },

  {
    model: 'ptSession',
    basePath: '/api/pt-sessions',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.PT_VIEW)],
    include: {
      enrollment: {
        include: {
          member:  { select: { id: true, firstName: true, lastName: true } },
          trainer: { select: { id: true, firstName: true, lastName: true } },
        },
      },
    },
    orderBy: { scheduledAt: 'asc' },
    hooks: {
      afterUpdate: async (req, res, data) => {
        // Decrement sessionsRemaining when a session is marked completed
        if (data.status === 'completed') {
          const prisma = require('../config/prisma')
          await prisma.ptEnrollment.update({
            where: { id: data.enrollmentId },
            data: { sessionsRemaining: { decrement: 1 } },
          })
          console.log(`[ptSession] Session ${data.id} completed — sessionsRemaining decremented`)
        }
      },
    },
  },

  // ── 9. NUTRITION & BODY TRACKING ──────────────────────────────────────────

  {
    model: 'nutritionPlan',
    basePath: '/api/nutrition-plans',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.NUTRITION_VIEW)],
    searchFields: ['title', 'goal'],
    include: {
      member:  { select: { id: true, firstName: true, lastName: true } },
      trainer: { select: { id: true, firstName: true, lastName: true } },
      meals: true,
    },
  },

  {
    model: 'nutritionMeal',
    basePath: '/api/nutrition-meals',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.NUTRITION_VIEW)],
    searchFields: ['mealName'],
    include: {
      plan: { include: { member: { select: { id: true, firstName: true, lastName: true } } } },
    },
  },

  {
    model: 'bodyMeasurement',
    basePath: '/api/body-measurements',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.MEASUREMENT_VIEW)],
    include: {
      member: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { measuredAt: 'desc' },
  },

  // ── 10. PAYMENTS ──────────────────────────────────────────────────────────

  {
    model: 'paymentMethod',
    basePath: '/api/payment-methods',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SETTINGS_MANAGE)],
    searchFields: ['name'],
  },

  {
    model: 'invoice',
    basePath: '/api/invoices',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.INVOICE_VIEW)],
    include: {
      member:       { select: { id: true, firstName: true, lastName: true } },
      subscription: { include: { plan: true } },
      ptEnrollment: true,
      order:        true,
      payments:     { include: { method: true } },
    },
    orderBy: { createdAt: 'desc' },
    hooks: {
      beforeUpdate: async (req, res, body) => {
        // Auto-mark invoice as paid when status is set to 'paid'
        if (body.status === 'paid' && !body.paidAt) {
          body.paidAt = new Date()
        }
        return body
      },
    },
  },

  {
    model: 'payment',
    basePath: '/api/payments',
    routes: ['getAll', 'getById', 'post', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.PAYMENT_VIEW)],
    include: {
      invoice: {
        include: { member: { select: { id: true, firstName: true, lastName: true } } },
      },
      method: true,
    },
    orderBy: { paidAt: 'desc' },
    hooks: {
      afterCreate: async (req, res, data) => {
        // After a payment is recorded, check if the invoice is fully settled
        const prisma = require('../config/prisma')
        const invoice = await prisma.invoice.findUnique({
          where: { id: data.invoiceId },
          include: { payments: true },
        })
        if (invoice) {
          const totalPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0)
          const net = Number(invoice.totalAmount) - Number(invoice.discount) + Number(invoice.tax)
          if (totalPaid >= net) {
            await prisma.invoice.update({
              where: { id: invoice.id },
              data: { status: 'paid' },
            })
            console.log(`[payment] Invoice ${invoice.id} fully paid — status updated`)
          }
        }
      },
    },
  },

  // ── 11. TRAINER PAYROLL ───────────────────────────────────────────────────

  {
    model: 'trainerPayroll',
    basePath: '/api/trainer-payroll',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.PAYROLL_VIEW)],
    include: {
      trainer: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { periodStart: 'desc' },
    hooks: {
      beforeCreate: async (req, res, body) => {
        // Auto-calculate totalPaid = baseSalary + bonus - deductions
        const base       = Number(body.baseSalary   ?? 0)
        const bonus      = Number(body.bonus        ?? 0)
        const deductions = Number(body.deductions   ?? 0)
        body.totalPaid   = base + bonus - deductions
        return body
      },
      beforeUpdate: async (req, res, body) => {
        // Recalculate if any component is being changed
        if (body.baseSalary !== undefined || body.bonus !== undefined || body.deductions !== undefined) {
          const prisma = require('../config/prisma')
          const id = parseInt(body.id ?? 0, 10)
          let existing = {}
          if (id) {
            existing = await prisma.trainerPayroll.findUnique({ where: { id } }) ?? {}
          }
          const base       = Number(body.baseSalary   ?? existing.baseSalary   ?? 0)
          const bonus      = Number(body.bonus        ?? existing.bonus        ?? 0)
          const deductions = Number(body.deductions   ?? existing.deductions   ?? 0)
          body.totalPaid   = base + bonus - deductions
        }
        return body
      },
    },
  },

  // ── 12. RETAIL / SHOP ─────────────────────────────────────────────────────

  {
    model: 'productCategory',
    basePath: '/api/product-categories',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SHOP_MANAGE)],
    searchFields: ['name'],
  },

  {
    model: 'product',
    basePath: '/api/products',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SHOP_VIEW)],
    searchFields: ['name'],
    include: { category: true },
  },

  {
    model: 'order',
    basePath: '/api/orders',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SHOP_VIEW)],
    include: {
      member:  { select: { id: true, firstName: true, lastName: true } },
      staff:   { select: { id: true, firstName: true, lastName: true } },
      items:   { include: { product: true } },
      invoices: true,
    },
    orderBy: { createdAt: 'desc' },
    hooks: {
      beforeCreate: async (req, res, body) => {
        // Auto-calculate order total from items if not supplied
        if (Array.isArray(body.items) && !body.total) {
          body.total = body.items.reduce(
            (sum, item) => sum + Number(item.unitPrice) * Number(item.quantity),
            0
          )
        }
        return body
      },
      afterCreate: async (req, res, data) => {
        // Deduct stock for each sold product
        if (Array.isArray(data.items)) {
          const prisma = require('../config/prisma')
          for (const item of data.items) {
            await prisma.product.update({
              where: { id: item.productId },
              data:  { stock: { decrement: item.quantity } },
            })
          }
          console.log(`[order] Stock decremented for order ${data.id}`)
        }
      },
    },
  },

  {
    model: 'orderItem',
    basePath: '/api/order-items',
    routes: ['getAll', 'getById', 'post', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.SHOP_VIEW)],
    include: {
      order:   true,
      product: true,
    },
  },

  // ── 13. EQUIPMENT ─────────────────────────────────────────────────────────

  {
    model: 'equipment',
    basePath: '/api/equipment',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.EQUIPMENT_VIEW)],
    searchFields: ['name', 'category'],
    include: { maintenanceLogs: true },
    orderBy: { createdAt: 'desc' },
  },

  {
    model: 'equipmentMaintenance',
    basePath: '/api/equipment-maintenance',
    routes: ['getAll', 'getById', 'post', 'patch', 'delete'],
    // middleware: [staffAuth, requirePermission(PERMISSIONS.EQUIPMENT_VIEW)],
    include: {
      equipment: true,
      staff:     { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { maintenanceDate: 'desc' },
    hooks: {
      afterCreate: async (req, res, data) => {
        // When a maintenance log is created, flip the equipment status to 'maintenance'
        const prisma = require('../config/prisma')
        await prisma.equipment.update({
          where: { id: data.equipmentId },
          data:  { status: 'maintenance' },
        })
        console.log(`[equipmentMaintenance] Equipment ${data.equipmentId} flagged as maintenance`)
      },
      afterUpdate: async (req, res, data) => {
        // When resolved, flip equipment back to 'operational'
        if (data.resolved === true) {
          const prisma = require('../config/prisma')
          await prisma.equipment.update({
            where: { id: data.equipmentId },
            data:  { status: 'operational' },
          })
          console.log(`[equipmentMaintenance] Equipment ${data.equipmentId} restored to operational`)
        }
      },
    },
  },

]

module.exports = { routeConfig }