import { mkdir, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

const UPLOAD_DIR = join(tmpdir(), 'claw-manager-uploads')
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
const MAX_ATTACHMENT_DATA_URL_BYTES = 8 * 1024 * 1024
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000
const EXPIRE_MS = 24 * 60 * 60 * 1000

let cleanupTimer: NodeJS.Timeout | null = null

function normalizeFileName(name: string): string {
  const trimmed = name.trim() || 'upload.bin'
  return trimmed.replace(/[^\w.\-() ]+/g, '_').slice(0, 120)
}

export interface StoredUploadMeta {
  id: string
  name: string
  mimeType: string
  sizeBytes: number
  createdAt: number
}

type StoredUploadRecord = StoredUploadMeta & {
  binPath: string
  metaPath: string
}

function pathsFor(id: string) {
  return {
    binPath: join(UPLOAD_DIR, `${id}.bin`),
    metaPath: join(UPLOAD_DIR, `${id}.json`),
  }
}

async function readRecord(id: string): Promise<StoredUploadRecord | null> {
  const { binPath, metaPath } = pathsFor(id)
  try {
    const raw = await readFile(metaPath, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<StoredUploadMeta>
    if (!parsed || typeof parsed !== 'object') return null
    if (typeof parsed.id !== 'string' || parsed.id !== id) return null
    if (typeof parsed.name !== 'string' || !parsed.name.trim()) return null
    if (typeof parsed.mimeType !== 'string' || !parsed.mimeType.trim()) return null
    if (typeof parsed.sizeBytes !== 'number' || !Number.isFinite(parsed.sizeBytes) || parsed.sizeBytes < 0) return null
    if (typeof parsed.createdAt !== 'number' || !Number.isFinite(parsed.createdAt)) return null
    return {
      id,
      name: parsed.name,
      mimeType: parsed.mimeType,
      sizeBytes: parsed.sizeBytes,
      createdAt: parsed.createdAt,
      binPath,
      metaPath,
    }
  } catch {
    return null
  }
}

async function cleanupExpiredUploads() {
  await mkdir(UPLOAD_DIR, { recursive: true })
  const now = Date.now()
  const dir = await readdir(UPLOAD_DIR)
  const metaIds = dir.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
  for (const id of metaIds) {
    const record = await readRecord(id)
    if (!record) {
      const { binPath, metaPath } = pathsFor(id)
      await Promise.allSettled([unlink(binPath), unlink(metaPath)])
      continue
    }
    if (now - record.createdAt <= EXPIRE_MS) continue
    await Promise.allSettled([unlink(record.binPath), unlink(record.metaPath)])
  }
}

function ensureCleanupLoop() {
  if (cleanupTimer) return
  cleanupTimer = setInterval(() => {
    void cleanupExpiredUploads()
  }, CLEANUP_INTERVAL_MS)
}

export async function saveUpload(params: {
  name: string
  mimeType: string
  bytes: Uint8Array
}): Promise<StoredUploadMeta> {
  const sizeBytes = params.bytes.byteLength
  if (sizeBytes <= 0) {
    throw new Error('Uploaded file is empty.')
  }
  if (sizeBytes > MAX_UPLOAD_BYTES) {
    throw new Error(`Uploaded file too large: max ${Math.floor(MAX_UPLOAD_BYTES / (1024 * 1024))}MB.`)
  }

  await mkdir(UPLOAD_DIR, { recursive: true })
  ensureCleanupLoop()

  const id = randomUUID()
  const createdAt = Date.now()
  const safeName = normalizeFileName(params.name)
  const mimeType = params.mimeType.trim() || 'application/octet-stream'
  const meta: StoredUploadMeta = {
    id,
    name: safeName,
    mimeType,
    sizeBytes,
    createdAt,
  }

  const { binPath, metaPath } = pathsFor(id)
  await writeFile(binPath, params.bytes)
  await writeFile(metaPath, JSON.stringify(meta), 'utf-8')
  return meta
}

export async function getUploadMeta(id: string): Promise<StoredUploadMeta | null> {
  const record = await readRecord(id)
  if (!record) return null
  return {
    id: record.id,
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
  }
}

export async function getUploadBytes(id: string): Promise<Uint8Array | null> {
  const record = await readRecord(id)
  if (!record) return null
  const fileInfo = await stat(record.binPath).catch(() => null)
  if (!fileInfo || !fileInfo.isFile()) return null
  const buf = await readFile(record.binPath)
  return new Uint8Array(buf)
}

export async function getUploadRecord(id: string): Promise<{
  id: string
  name: string
  mimeType: string
  sizeBytes: number
  createdAt: number
  bytes: Uint8Array
} | null> {
  const record = await readRecord(id)
  if (!record) return null
  const bytes = await getUploadBytes(id)
  if (!bytes) return null
  return {
    id: record.id,
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
    bytes,
  }
}

export async function buildUploadDataUrl(id: string): Promise<{
  name: string
  mimeType: string
  sizeBytes: number
  dataUrl: string
} | null> {
  const record = await readRecord(id)
  if (!record) return null
  if (record.sizeBytes > MAX_ATTACHMENT_DATA_URL_BYTES) {
    throw new Error(`Attachment too large to inline: ${record.name} (max ${Math.floor(MAX_ATTACHMENT_DATA_URL_BYTES / (1024 * 1024))}MB).`)
  }
  const bytes = await getUploadBytes(id)
  if (!bytes) return null
  const base64 = Buffer.from(bytes).toString('base64')
  return {
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    dataUrl: `data:${record.mimeType};base64,${base64}`,
  }
}
