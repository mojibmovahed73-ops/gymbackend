/**
 * queryBuilder.js
 *
 * Parses Express req.query into a Prisma-compatible query object.
 *
 * Supported query params:
 *   Simple search:
 *     ?search=john                 → OR across all searchFields with contains (insensitive)
 *
 *   Advanced field operators:
 *     ?firstName_contains=john
 *     ?salary_gte=1000
 *     ?salary_lte=5000
 *     ?status_eq=active
 *     ?createdAt_gte=2024-01-01
 *
 *   Ordering:
 *     ?orderBy=createdAt:desc
 *     ?orderBy=firstName:asc
 *
 *   Pagination:
 *     ?page=1&limit=20            (default: page=1, limit=20)
 *     ?limit=0                    → disables pagination (returns all)
 */

const OPERATOR_MAP = {
  contains:   'contains',
  eq:         'equals',
  gte:        'gte',
  lte:        'lte',
  gt:         'gt',
  lt:         'lt',
  not:        'not',
  startsWith: 'startsWith',
  endsWith:   'endsWith',
}

const RESERVED_KEYS = new Set([
  'search', 'page', 'limit', 'orderBy', 'include',
])

/**
 * @param {object}   query        - req.query
 * @param {string[]} searchFields - fields to search across for ?search=
 * @returns {{ where, orderBy, skip, take, _page, _limit }}
 */
function buildQuery(query, searchFields = []) {
  const conditions = []

  // ── Simple search ─────────────────────────────────────────────────────────
  if (query.search && searchFields.length > 0) {
    conditions.push({
      OR: searchFields.map((field) => ({
        [field]: { contains: query.search, mode: 'insensitive' },
      })),
    })
  }

  // ── Advanced field operators ──────────────────────────────────────────────
  for (const [key, value] of Object.entries(query)) {
    if (RESERVED_KEYS.has(key)) continue

    const lastUnderscore = key.lastIndexOf('_')

    if (lastUnderscore === -1) {
      // No operator suffix — treat as exact equals
      conditions.push({ [key]: { equals: castValue(value) } })
      continue
    }

    const field       = key.slice(0, lastUnderscore)
    const operatorKey = key.slice(lastUnderscore + 1)
    const prismaOp    = OPERATOR_MAP[operatorKey]

    if (!prismaOp) continue // unknown operator — skip silently

    const isStringOp = ['contains', 'startsWith', 'endsWith'].includes(operatorKey)

    conditions.push({
      [field]: isStringOp
        ? { [prismaOp]: value, mode: 'insensitive' }
        : { [prismaOp]: castValue(value) },
    })
  }

  const where = conditions.length > 0 ? { AND: conditions } : {}

  // ── OrderBy ───────────────────────────────────────────────────────────────
  let orderBy = { id: 'asc' } // default
  if (query.orderBy) {
    const [field, direction] = query.orderBy.split(':')
    if (field) {
      orderBy = { [field]: direction === 'desc' ? 'desc' : 'asc' }
    }
  }

  // ── Pagination ────────────────────────────────────────────────────────────
  const _limit = parseInt(query.limit ?? '20', 10)
  const _page  = Math.max(1, parseInt(query.page ?? '1', 10))

  const pagination =
    _limit === 0
      ? {} // no pagination — return all
      : { skip: (_page - 1) * _limit, take: _limit }

  return { where, orderBy, ...pagination, _page, _limit }
}

/**
 * Casts string query-param values to appropriate JS types.
 * @param {string} value
 * @returns {boolean|null|number|string}
 */
function castValue(value) {
  if (value === 'true')  return true
  if (value === 'false') return false
  if (value === 'null')  return null
  const num = Number(value)
  if (!isNaN(num) && value.trim() !== '') return num
  return value
}

module.exports = { buildQuery }