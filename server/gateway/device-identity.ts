import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { createHash, sign, generateKeyPairSync, createPrivateKey } from 'node:crypto'

interface StoredIdentity {
  version: 1
  deviceId: string
  publicKey: string  // base64url-encoded raw 32-byte Ed25519 public key
  privateKey: string // base64url-encoded raw 32-byte Ed25519 private seed
  createdAtMs: number
}

export interface DeviceIdentity {
  deviceId: string
  publicKey: string
  privateKey: string
}

const IDENTITY_DIR = join(homedir(), '.openclaw', 'clawpilot')
const IDENTITY_FILE = join(IDENTITY_DIR, 'device-identity.json')

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64url')
}

function base64UrlDecode(str: string): Buffer {
  return Buffer.from(str, 'base64url')
}

function fingerprintPublicKey(publicKeyRaw: Buffer): string {
  return createHash('sha256').update(publicKeyRaw).digest('hex')
}

function generateIdentity(): DeviceIdentity {
  // Generate Ed25519 keypair using Node.js crypto
  const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  })

  // Extract raw 32-byte keys from DER encoding
  // Ed25519 SPKI DER: 12-byte header + 32-byte key
  const publicKeyRaw = publicKey.subarray(publicKey.length - 32)
  // Ed25519 PKCS8 DER: 16-byte header + 32-byte seed
  const privateKeyRaw = privateKey.subarray(privateKey.length - 32)

  const deviceId = fingerprintPublicKey(publicKeyRaw)

  return {
    deviceId,
    publicKey: base64UrlEncode(publicKeyRaw),
    privateKey: base64UrlEncode(privateKeyRaw),
  }
}

export function loadOrCreateDeviceIdentity(): DeviceIdentity {
  try {
    const raw = readFileSync(IDENTITY_FILE, 'utf-8')
    const parsed = JSON.parse(raw) as StoredIdentity
    if (
      parsed?.version === 1 &&
      typeof parsed.deviceId === 'string' &&
      typeof parsed.publicKey === 'string' &&
      typeof parsed.privateKey === 'string'
    ) {
      // Verify deviceId matches public key fingerprint
      const pubKeyRaw = base64UrlDecode(parsed.publicKey)
      const derivedId = fingerprintPublicKey(pubKeyRaw)
      return {
        deviceId: derivedId,
        publicKey: parsed.publicKey,
        privateKey: parsed.privateKey,
      }
    }
  } catch {
    // fall through to generate
  }

  console.log('[device-identity] Generating new device identity...')
  const identity = generateIdentity()
  const stored: StoredIdentity = {
    version: 1,
    deviceId: identity.deviceId,
    publicKey: identity.publicKey,
    privateKey: identity.privateKey,
    createdAtMs: Date.now(),
  }

  try {
    mkdirSync(IDENTITY_DIR, { recursive: true })
    writeFileSync(IDENTITY_FILE, JSON.stringify(stored, null, 2))
    console.log(`[device-identity] Identity saved to ${IDENTITY_FILE}`)
  } catch (e) {
    console.warn(`[device-identity] Could not save identity: ${(e as Error).message}`)
  }

  return identity
}

export function buildDeviceAuthPayload(params: {
  deviceId: string
  clientId: string
  clientMode: string
  role: string
  scopes: string[]
  signedAtMs: number
  token: string | null
  nonce: string
}): string {
  const scopes = params.scopes.join(',')
  const token = params.token ?? ''
  return [
    'v2',
    params.deviceId,
    params.clientId,
    params.clientMode,
    params.role,
    scopes,
    String(params.signedAtMs),
    token,
    params.nonce,
  ].join('|')
}

export function signPayload(privateKeyBase64Url: string, payload: string): string {
  const privateKeyRaw = base64UrlDecode(privateKeyBase64Url)

  // Build PKCS8 DER wrapper for Ed25519 private key seed
  // 30 2e 02 01 00 30 05 06 03 2b 65 70 04 22 04 20 + 32-byte seed
  const pkcs8Header = Buffer.from('302e020100300506032b657004220420', 'hex')
  const pkcs8Der = Buffer.concat([pkcs8Header, privateKeyRaw])

  const keyObject = createPrivateKey({
    key: pkcs8Der,
    format: 'der',
    type: 'pkcs8',
  })

  const data = Buffer.from(payload, 'utf-8')
  const signature = sign(null, data, keyObject)
  return base64UrlEncode(signature)
}
