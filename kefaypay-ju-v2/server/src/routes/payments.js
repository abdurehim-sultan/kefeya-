import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { supabaseAdmin } from '../services/supabase.js'
import { requireAuth } from '../middleware/auth.js'
import { createIncomingPayment, createQuote, startOutgoingAuthorization, finishOutgoingAuthorization, getIncomingPayment, isLiveOpenPayments } from '../services/openPayments.js'

const router = Router()
const demoRows = []
const sessions = new Map()
const inputSchema = z.object({ merchantName: z.string().trim().min(2).max(100), amount: z.coerce.number().positive().max(1000000), description: z.string().trim().min(2).max(180), assetCode: z.string().trim().length(3).default('ETB'), assetScale: z.coerce.number().int().min(0).max(9).default(2) })
const reference = () => `KP-${Date.now().toString().slice(-7)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`

async function saveRecord(record) {
  if (!supabaseAdmin) { demoRows.unshift(record); return record }
  const { data, error } = await supabaseAdmin.from('payments').insert(record).select().single()
  if (error) throw error
  return data
}

async function getRecords(status) {
  if (!supabaseAdmin) return status ? demoRows.filter(row => row.status === status) : demoRows
  let query = supabaseAdmin.from('payments').select('*').order('created_at', { ascending: false }).limit(100)
  if (status) query = query.eq('status', status)
  const { data, error } = await query
  if (error) throw error
  return data || []
}

async function getRecord(id) {
  const rows = await getRecords()
  return rows.find(row => row.id === id || row.reference === id)
}

async function updateRecord(id, values) {
  if (!supabaseAdmin) {
    const row = demoRows.find(item => item.id === id || item.reference === id)
    if (row) Object.assign(row, values)
    return row
  }
  const { data, error } = await supabaseAdmin.from('payments').update(values).eq('id', id).select().single()
  if (error) throw error
  return data
}

router.get('/', requireAuth, async (req, res, next) => {
  try { res.json({ payments: await getRecords(req.query.status) }) } catch (error) { next(error) }
})

router.post('/incoming', requireAuth, async (req, res, next) => {
  try {
    const parsed = inputSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment request.' })
    const values = parsed.data
    let incoming = null
    if (isLiveOpenPayments()) incoming = await createIncomingPayment({ amount: values.amount, assetCode: values.assetCode, assetScale: values.assetScale, description: values.description, reference: reference() })
    const record = await saveRecord({
      id: crypto.randomUUID(),
      reference: reference(),
      merchant_name: values.merchantName,
      description: values.description,
      amount: values.amount,
      asset_code: values.assetCode,
      asset_scale: values.assetScale,
      status: 'pending',
      payment_mode: isLiveOpenPayments() ? 'open-payments' : 'mock',
      incoming_payment_url: incoming?.id || null,
      created_by: req.user?.id || null,
      metadata: { source: 'merchant-qr' },
      created_at: new Date().toISOString()
    })
    if (incoming?.id) sessions.set(record.id, { incomingPaymentUrl: incoming.id, incomingAccessToken: incoming.accessToken, receiverResourceServer: incoming.resourceServer, createdAt: Date.now() })
    res.status(201).json({ payment: record, mode: isLiveOpenPayments() ? 'open-payments' : 'mock' })
  } catch (error) { next(error) }
})

router.post('/:id/quote', requireAuth, async (req, res, next) => {
  try {
    if (!isLiveOpenPayments()) return res.status(409).json({ error: 'Quotes require PAYMENT_MODE=open-payments and valid Open Payments wallet configuration.' })
    const payment = await getRecord(req.params.id)
    if (!payment?.incoming_payment_url) return res.status(404).json({ error: 'Incoming payment resource not found.' })
    const quote = await createQuote({ incomingPaymentUrl: payment.incoming_payment_url })
    const session = sessions.get(payment.id) || {}
    sessions.set(payment.id, { ...session, quoteUrl: quote.id, quote, quotedAt: Date.now() })
    await updateRecord(payment.id, { quote_url: quote.id, status: 'authorizing' })
    res.status(201).json({ quote })
  } catch (error) { next(error) }
})

router.post('/:id/outgoing', requireAuth, async (req, res, next) => {
  try {
    if (!isLiveOpenPayments()) return res.status(409).json({ error: 'Outgoing payments require live Open Payments configuration.' })
    const payment = await getRecord(req.params.id)
    const session = sessions.get(payment?.id)
    if (!payment || !session?.quoteUrl) return res.status(404).json({ error: 'Create a quote before requesting sender authorization.' })
    const authorization = await startOutgoingAuthorization({ quote: session.quote, paymentId: payment.id })
    sessions.set(payment.id, { ...session, ...authorization.session })
    res.status(201).json({ redirect: authorization.redirect, quote: session.quote })
  } catch (error) { next(error) }
})

router.get('/open-payments/callback', async (req, res) => {
  const { paymentId, interact_ref: interactRef } = req.query
  if (!paymentId || !interactRef) return res.status(400).send('Missing payment authorization response.')
  try {
    const session = sessions.get(String(paymentId))
    if (!session) return res.status(400).send('Payment authorization session expired. Restart checkout.')
    const outgoing = await finishOutgoingAuthorization({ session, interactRef: String(interactRef) })
    sessions.set(String(paymentId), { ...session, outgoingPaymentUrl: outgoing.id, outgoingAccessToken: outgoing.accessToken, outgoingCreatedAt: Date.now() })
    await updateRecord(String(paymentId), { status: 'processing', outgoing_payment_url: outgoing.id })
    res.redirect(`${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/scan?payment=${encodeURIComponent(paymentId)}&state=processing`)
  } catch (error) { res.status(400).send(error.message || 'Could not complete sender authorization.') }
})

router.post('/:id/verify', requireAuth, async (req, res, next) => {
  try {
    const payment = await getRecord(req.params.id)
    if (!payment) return res.status(404).json({ error: 'Payment not found.' })
    if (payment.payment_mode !== 'open-payments' || !payment.incoming_payment_url) return res.json({ verified: false, status: payment.status, message: 'Demo record: no provider confirmation is available.' })
    const session = sessions.get(payment.id)
    if (!session?.incomingAccessToken) return res.json({ verified: false, status: payment.status, message: 'The provider verification session is not available. Start a new checkout session.' })
    const resource = await getIncomingPayment({ incomingPaymentUrl: payment.incoming_payment_url, accessToken: session.incomingAccessToken, resourceServer: session.receiverResourceServer })
    const expected = BigInt(resource.incomingAmount?.value || '0')
    const received = BigInt(resource.receivedAmount?.value || '0')
    const verified = Boolean(resource.completed) && received >= expected
    if (verified && payment.status !== 'completed') await updateRecord(payment.id, { status: 'completed', provider_status: resource.state || 'completed', verified_at: new Date().toISOString() })
    const refreshed = await getRecord(payment.id)
    res.json({ verified, status: refreshed.status, providerStatus: resource.state, receivedAmount: resource.receivedAmount, message: verified ? 'Recipient wallet confirms the full amount.' : 'Provider has not confirmed the full incoming amount.' })
  } catch (error) { next(error) }
})

router.post('/:id/demo-confirm', async (_req, res) => res.status(409).json({ error: 'Demo payment confirmation is disabled. Demo records cannot be marked paid.' }))

export default router
