import "dotenv/config"
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import rateLimit from 'express-rate-limit'
import paymentsRouter from './routes/payments.js'
import { optionalAuth } from './middleware/auth.js'

const app = express()
const here = path.dirname(fileURLToPath(import.meta.url))
const clientDist = path.resolve(here, '../../client/dist')

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({ origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(value => value.trim()) }))
app.use(express.json({ limit: '100kb' }))
app.use(optionalAuth)
app.use('/api', rateLimit({ windowMs: 60000, limit: 120, standardHeaders: true, legacyHeaders: false }))
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'KefayPay JU API', paymentMode: process.env.PAYMENT_MODE || 'demo' }))
app.use('/api/payments', paymentsRouter)
app.use(express.static(clientDist))
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next()
  res.sendFile(path.join(clientDist, 'index.html'))
})
app.use((error, _req, res, _next) => {
  res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'Unexpected server error.' : error.message })
})

const port = Number(process.env.PORT || 4000)
app.listen(port, '0.0.0.0', () => console.log(`KefayPay JU API listening on ${port}`))
