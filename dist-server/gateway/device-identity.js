import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { createHash, sign, generateKeyPairSync, createPrivateKey } from 'node:crypto';
const IDENTITY_DIR = join(homedir(), '.openclaw', 'clawpilot');
const IDENTITY_FILE = join(IDENTITY_DIR, 'device-identity.json');
function base64UrlEncode(buf) {
    return buf.toString('base64url');
}
function base64UrlDecode(str) {
    return Buffer.from(str, 'base64url');
}
function fingerprintPublicKey(publicKeyRaw) {
    return createHash('sha256').update(publicKeyRaw).digest('hex');
}
function generateIdentity() {
    // Generate Ed25519 keypair using Node.js crypto
    const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
        publicKeyEncoding: { type: 'spki', format: 'der' },
        privateKeyEncoding: { type: 'pkcs8', format: 'der' },
    });
    // Extract raw 32-byte keys from DER encoding
    // Ed25519 SPKI DER: 12-byte header + 32-byte key
    const publicKeyRaw = publicKey.subarray(publicKey.length - 32);
    // Ed25519 PKCS8 DER: 16-byte header + 32-byte seed
    const privateKeyRaw = privateKey.subarray(privateKey.length - 32);
    const deviceId = fingerprintPublicKey(publicKeyRaw);
    return {
        deviceId,
        publicKey: base64UrlEncode(publicKeyRaw),
        privateKey: base64UrlEncode(privateKeyRaw),
    };
}
export function loadOrCreateDeviceIdentity() {
    try {
        const raw = readFileSync(IDENTITY_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed?.version === 1 &&
            typeof parsed.deviceId === 'string' &&
            typeof parsed.publicKey === 'string' &&
            typeof parsed.privateKey === 'string') {
            // Verify deviceId matches public key fingerprint
            const pubKeyRaw = base64UrlDecode(parsed.publicKey);
            const derivedId = fingerprintPublicKey(pubKeyRaw);
            return {
                deviceId: derivedId,
                publicKey: parsed.publicKey,
                privateKey: parsed.privateKey,
            };
        }
    }
    catch {
        // fall through to generate
    }
    console.log('[device-identity] Generating new device identity...');
    const identity = generateIdentity();
    const stored = {
        version: 1,
        deviceId: identity.deviceId,
        publicKey: identity.publicKey,
        privateKey: identity.privateKey,
        createdAtMs: Date.now(),
    };
    try {
        mkdirSync(IDENTITY_DIR, { recursive: true });
        writeFileSync(IDENTITY_FILE, JSON.stringify(stored, null, 2));
        console.log(`[device-identity] Identity saved to ${IDENTITY_FILE}`);
    }
    catch (e) {
        console.warn(`[device-identity] Could not save identity: ${e.message}`);
    }
    return identity;
}
export function buildDeviceAuthPayload(params) {
    const scopes = params.scopes.join(',');
    const token = params.token ?? '';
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
    ].join('|');
}
export function signPayload(privateKeyBase64Url, payload) {
    const privateKeyRaw = base64UrlDecode(privateKeyBase64Url);
    // Build PKCS8 DER wrapper for Ed25519 private key seed
    // 30 2e 02 01 00 30 05 06 03 2b 65 70 04 22 04 20 + 32-byte seed
    const pkcs8Header = Buffer.from('302e020100300506032b657004220420', 'hex');
    const pkcs8Der = Buffer.concat([pkcs8Header, privateKeyRaw]);
    const keyObject = createPrivateKey({
        key: pkcs8Der,
        format: 'der',
        type: 'pkcs8',
    });
    const data = Buffer.from(payload, 'utf-8');
    const signature = sign(null, data, keyObject);
    return base64UrlEncode(signature);
}
//# sourceMappingURL=device-identity.js.map