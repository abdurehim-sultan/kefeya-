import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import { createAuthenticatedClient, isFinalizedGrantWithAccessToken, isPendingGrant } from '@interledger/open-payments'

let clientPromise
const pendingGrants = new Map()

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing Open Payments configuration: ${name}`)
  return value
}

export function isLiveOpenPayments() {
  return process.env.PAYMENT_MODE === 'open-payments'
}

function ensureAsset(wallet, requestedCode, requestedScale) {
  const assetCode = requestedCode || wallet.assetCode
  const assetScale = requestedScale ?? wallet.assetScale
  if (wallet.assetCode !== assetCode || wallet.assetScale !== assetScale) throw new Error(`Wallet asset is ${wallet.assetCode}/${wallet.assetScale}; requested asset is ${assetCode}/${assetScale}. Use matching wallet asset metadata or implement a reviewed conversion flow.`)
  return { assetCode, assetScale }
}

async function getClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const keyPath = required('OPEN_PAYMENTS_PRIVATE_KEY_PATH')
      await fs.access(keyPath)
      return createAuthenticatedClient({
        walletAddressUrl: required('OPEN_PAYMENTS_CLIENT_WALLET_ADDRESS'),
        privateKey: keyPath,
        keyId: required('OPEN_PAYMENTS_KEY_ID')
      })
    })()
  }
  return clientPromise
}

async function accessToken(client, authServer, access) {
  const grant = await client.grant.request({ url: authServer }, { access_token: { access } })
  if (!isFinalizedGrantWithAccessToken(grant)) throw new Error('Authorization server did not issue the requested access grant.')
  return grant.access_token.value
}

export async function createIncomingPayment({ amount, assetCode, assetScale, description, reference }) {
  const client = await getClient()
  const receiverUrl = required('OPEN_PAYMENTS_RECEIVER_WALLET_URL')
  const receiver = await client.walletAddress.get({ url: receiverUrl })
  const asset = ensureAsset(receiver, assetCode, assetScale)
  const incomingAccessToken = await accessToken(client, receiver.authServer, [{ type: 'incoming-payment', actions: ['create', 'read', 'complete'] }])
  const incoming = await client.incomingPayment.create(
    { url: receiver.resourceServer, accessToken: incomingAccessToken },
    {
      walletAddress: receiver.id,
      incomingAmount: { value: String(Math.round(Number(amount) * (10 ** asset.assetScale))), assetCode: asset.assetCode, assetScale: asset.assetScale },
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      metadata: { description, reference }
    }
  )
  return { ...incoming, accessToken: incomingAccessToken, resourceServer: receiver.resourceServer }
}

export async function createQuote({ incomingPaymentUrl }) {
  const client = await getClient()
  const senderUrl = required('OPEN_PAYMENTS_SENDER_WALLET_URL')
  const sender = await client.walletAddress.get({ url: senderUrl })
  const quoteToken = await accessToken(client, sender.authServer, [{ type: 'quote', actions: ['create', 'read'] }])
  const quote = await client.quote.create(
    { url: sender.resourceServer, accessToken: quoteToken },
    { method: 'ilp', walletAddress: sender.id, receiver: incomingPaymentUrl }
  )
  return { ...quote, incomingPaymentUrl, senderWalletId: sender.id, senderResourceServer: sender.resourceServer, senderAuthServer: sender.authServer }
}

export async function startOutgoingAuthorization({ quote, paymentId }) {
  const client = await getClient()
  const senderUrl = required('OPEN_PAYMENTS_SENDER_WALLET_URL')
  const sender = await client.walletAddress.get({ url: senderUrl })
  const nonce = crypto.randomUUID()
  const callback = `${required('APP_PUBLIC_URL')}/api/payments/open-payments/callback?paymentId=${encodeURIComponent(paymentId)}`
  const grant = await client.grant.request(
    { url: sender.authServer },
    {
      access_token: {
        access: [{
          identifier: sender.id,
          type: 'outgoing-payment',
          actions: ['create', 'read'],
          limits: { debitAmount: quote.debitAmount, receiver: quote.incomingPaymentUrl }
        }]
      },
      interact: { start: ['redirect'], finish: { method: 'redirect', uri: callback, nonce } }
    }
  )
  if (!isPendingGrant(grant)) throw new Error('The sender authorization server did not return an interactive grant.')
  const session = {
    nonce,
    continueUri: grant.continue.uri,
    continueAccessToken: grant.continue.access_token.value,
    senderWalletId: sender.id,
    senderResourceServer: sender.resourceServer,
    quoteUrl: quote.id,
    createdAt: Date.now()
  }
  pendingGrants.set(paymentId, session)
  return { redirect: grant.interact.redirect, session }
}

export async function finishOutgoingAuthorization({ session, interactRef }) {
  if (Date.now() - session.createdAt > 10 * 60 * 1000) throw new Error('Sender authorization expired. Restart checkout.')
  const client = await getClient()
  const grant = await client.grant.continue(
    { accessToken: session.continueAccessToken, url: session.continueUri },
    { interact_ref: interactRef }
  )
  if (!isFinalizedGrantWithAccessToken(grant)) throw new Error('Sender authorization has not been finalized.')
  const outgoing = await client.outgoingPayment.create(
    { url: session.senderResourceServer, accessToken: grant.access_token.value },
    { walletAddress: session.senderWalletId, quoteId: session.quoteUrl }
  )
  return { ...outgoing, accessToken: grant.access_token.value }
}

export async function getIncomingPayment({ incomingPaymentUrl, accessToken: token, resourceServer }) {
  const client = await getClient()
  const receiver = await client.walletAddress.get({ url: required('OPEN_PAYMENTS_RECEIVER_WALLET_URL') })
  return client.incomingPayment.get(
    { url: resourceServer || receiver.resourceServer, accessToken: token || required('OPEN_PAYMENTS_INCOMING_ACCESS_TOKEN') },
    { url: incomingPaymentUrl }
  )
}
