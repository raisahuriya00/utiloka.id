// src/app/api/storage/upload/route.ts
// Unified validated upload endpoint for public listing media and private transaction/dispute evidence.
import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { isServerlessMissingSupabase, isSupabaseConfigured, serverlessDbUnavailableResponse } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { getDevTransactionById, getDevUser, resolveUploadDir } from '@/lib/dev-store'
import { logSubmissionDiag } from '@/lib/diag-log'

const ALLOWED_BUCKETS = new Set([
  'listing-images',
  'avatars',
  'transaction-evidence',
  'dispute-evidence',
])

const IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
const VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime'])

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_AVATAR_BYTES = 2 * 1024 * 1024
const MAX_VIDEO_BYTES = 25 * 1024 * 1024

function sanitizeExt(filename: string, mime: string): string {
  const extFromName = filename.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (extFromName && extFromName.length <= 5) return extFromName
  if (mime === 'image/png') return 'png'
  if (mime === 'image/webp') return 'webp'
  if (mime === 'video/webm') return 'webm'
  if (mime === 'video/mp4') return 'mp4'
  if (mime === 'video/quicktime') return 'mov'
  return 'jpg'
}

export async function POST(request: NextRequest) {
  if (isServerlessMissingSupabase()) {
    logSubmissionDiag({ feature: 'MEDIA_UPLOAD', result: 'error', error: 'SUPABASE_NOT_CONFIGURED on Vercel' })
    return serverlessDbUnavailableResponse()
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const bucket = String(formData.get('bucket') || 'listing-images')
    const transactionId = formData.get('transactionId') ? String(formData.get('transactionId')) : null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }
    if (!ALLOWED_BUCKETS.has(bucket)) {
      return NextResponse.json({ error: 'Invalid upload bucket' }, { status: 400 })
    }

    const mime = file.type.toLowerCase()
    const isImage = IMAGE_MIMES.has(mime)
    const isVideo = VIDEO_MIMES.has(mime)

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: 'Unsupported file type. Allowed: JPG, PNG, WebP images or MP4, WebM, MOV videos.' },
        { status: 400 }
      )
    }

    if (bucket === 'avatars' && !isImage) {
      return NextResponse.json({ error: 'Avatars must be JPG, PNG, or WebP images' }, { status: 400 })
    }

    const maxBytes =
      bucket === 'avatars' ? MAX_AVATAR_BYTES : isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES

    if (file.size > maxBytes) {
      const limitMb = Math.round(maxBytes / (1024 * 1024))
      return NextResponse.json(
        { error: `File exceeds maximum size of ${limitMb}MB` },
        { status: 400 }
      )
    }

    if (bucket === 'transaction-evidence' && !transactionId) {
      return NextResponse.json(
        { error: 'transactionId is required for transaction evidence uploads' },
        { status: 400 }
      )
    }

    const media_type = isVideo ? 'video' : 'image'
    const ext = sanitizeExt(file.name, mime)
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

    if (!isSupabaseConfigured()) {
      const devUser = await getDevUser()
      if (!devUser) {
        return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })
      }

      if (bucket === 'transaction-evidence' && transactionId) {
        const { transaction } = getDevTransactionById(transactionId)
        if (!transaction) {
          return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
        }
        if (
          transaction.owner_id !== devUser.id &&
          transaction.requester_id !== devUser.id &&
          devUser.role !== 'admin'
        ) {
          return NextResponse.json({ error: 'Forbidden: not a transaction participant' }, { status: 403 })
        }
      }

      const folderName =
        bucket === 'transaction-evidence' && transactionId
          ? path.join(bucket, transactionId)
          : path.join(bucket, devUser.id)
      const uploadRoot = resolveUploadDir()
      const targetDir = path.join(uploadRoot, folderName)
      fs.mkdirSync(targetDir, { recursive: true })

      const buffer = Buffer.from(await file.arrayBuffer())
      const filePath = path.join(targetDir, uniqueName)
      fs.writeFileSync(filePath, buffer)

      const storagePath = `${folderName.replace(/\\/g, '/')}/${uniqueName}`
      const url = `/api/storage/file?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(
        bucket === 'transaction-evidence' && transactionId
          ? `${transactionId}/${uniqueName}`
          : `${devUser.id}/${uniqueName}`
      )}`

      return NextResponse.json({
        url,
        path: storagePath,
        media_type,
        is_private: bucket === 'transaction-evidence' || bucket === 'dispute-evidence',
      })
    }

    // Supabase Storage mode
    const supabase = await createRouteSupabase()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (bucket === 'transaction-evidence' && transactionId) {
      const { data: tx } = await supabase
        .from('transactions')
        .select('owner_id, requester_id')
        .eq('id', transactionId)
        .single()
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .single()
      const isAdmin = profile?.role === 'admin'
      if (!tx || (tx.owner_id !== user.id && tx.requester_id !== user.id && !isAdmin)) {
        return NextResponse.json({ error: 'Forbidden: not a transaction participant' }, { status: 403 })
      }
    }

    const storagePath =
      bucket === 'transaction-evidence' && transactionId
        ? `${transactionId}/${uniqueName}`
        : `${user.id}/${uniqueName}`

    const arrayBuf = await file.arrayBuffer()
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(storagePath, arrayBuf, { contentType: mime, upsert: false })

    if (error || !data) {
      return NextResponse.json({ error: error?.message || 'Upload failed' }, { status: 500 })
    }

    const isPrivate = bucket === 'transaction-evidence' || bucket === 'dispute-evidence'
    if (!isPrivate) {
      const {
        data: { publicUrl },
      } = supabase.storage.from(bucket).getPublicUrl(data.path)
      return NextResponse.json({ url: publicUrl, path: data.path, media_type, is_private: false })
    }

    const proxyUrl = `/api/storage/file?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(data.path)}`
    return NextResponse.json({ url: proxyUrl, path: data.path, media_type, is_private: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    )
  }
}
