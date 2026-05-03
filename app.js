require('dotenv/config')

const express = require('express')
const cors    = require('cors')
const helmet  = require('helmet')
const morgan  = require('morgan')


const { registerRoutes } = require('./factory/routeFactory')
const { routeConfig }    = require('./routes/RouteConfig')
const authRoutes         = require('./routes/auth_routes')
const { default: chalk } = require('chalk')

const app = express()

app.use(helmet())
app.use(cors({ origin: process.env.CORS_ORIGIN ?? '*' }))
app.use(express.json())
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))

app.get('/health', (_, res) => res.json({ status: 'ok' }))

app.use('/api/auth', authRoutes)
registerRoutes(app, routeConfig)

// 404
app.use((req, res) => {
  res.status(404).json({ message: `${req.method} ${req.originalUrl} not found` })
})

// Global error handler
app.use((err, req, res, next) => {
  const PRISMA_ERRORS = {
    P2002: { status: 409, message: `Duplicate value on: ${err.meta?.target}` },
    P2025: { status: 404, message: 'Record not found'                        },
    P2003: { status: 400, message: 'Related record does not exist'            },
    P2014: { status: 400, message: 'Relation constraint violated'             },
  }

  const prismaError = PRISMA_ERRORS[err.code]
  if (prismaError) return res.status(prismaError.status).json({ message: prismaError.message })

  const status = err.status ?? err.statusCode ?? 500
  console.error(`[${status}] ${req.method} ${req.originalUrl} —`, err.message)

  res.status(status).json({
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  })
})

const PORT = process.env.PORT ?? 8000
app.listen(PORT, () => {
  console.log(chalk.bgBlue(`Server running on port ${PORT}`))
})