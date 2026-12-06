// src/app/api/storage/file/route.ts
// Access-controlled media retrieval route.
// Public buckets (listing-images, avatars) are readable directly;
// Private buckets (transaction-evidence, dispute-evidence) enforce participant/admin auth.
import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { getDevTransactionById, getDevUser, resolveUploadDir } from '@/lib/dev-store'

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const bucket = searchParams.get('bucket') || ''
  const filePathParam = searchParams.get('path') || ''

  if (!bucket || !filePathParam || filePathParam.includes('..')) {
    return NextResponse.json({ error: 'Invalid file request' }, { status: 400 })
  }

  const isPrivate = bucket === 'transaction-evidence' || bucket === 'dispute-evidence'
  const folderOwnerOrTx = filePathParam.split('/')[0]

  if (!isSupabaseConfigured()) {
    if (isPrivate) {
      const devUser = await getDevUser()
      if (!devUser) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      const isAdmin = devUser.role === 'admin'
      if (bucket === 'transaction-evidence') {
        const { transaction } = getDevTransactionById(folderOwnerOrTx)
        if (!transaction) return NextResponse.json({ error: 'Not found' }, { status: 404 })
        if (transaction.owner_id !== devUser.id && transaction.requester_id !== devUser.id && !isAdmin) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }
      } else if (bucket === 'dispute-evidence') {
        if (folderOwnerOrTx !== devUser.id && !isAdmin) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }
      }
    }

    const uploadRoot = resolveUploadDir()
    const resolved = path.join(/*turbopackIgnore: true*/ uploadRoot, bucket, filePathParam)
    if (!resolved.startsWith(uploadRoot) || !fs.existsSync(/*turbopackIgnore: true*/ resolved)) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    const bytes = fs.readFileSync(/*turbopackIgnore: true*/ resolved)
    const ext = path.extname(resolved).replace('.', '').toLowerCase()
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream',
        'Cache-Control': isPrivate ? 'private, max-age=300' : 'public, max-age=86400',
      },
    })
  }

  // Supabase mode
  const supabase = await createRouteSupabase()
  if (isPrivate) {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()
    const isAdmin = profile?.role === 'admin'

    if (bucket === 'transaction-evidence') {
      const { data: tx } = await supabase
        .from('transactions')
        .select('owner_id, requester_id')
        .eq('id', folderOwnerOrTx)
        .single()
      if (!tx) return NextResponse.json({ error: 'Not found' }, { status: 404 })
      if (tx.owner_id !== user.id && tx.requester_id !== user.id && !isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    } else if (bucket === 'dispute-evidence') {
      if (folderOwnerOrTx !== user.id && !isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }
  }

  const { data: blob, error } = await supabase.storage.from(bucket).download(filePathParam)
  if (error || !blob) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 })
  }

  const buffer = await blob.arrayBuffer()
  const ext = path.extname(filePathParam).replace('.', '').toLowerCase()
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': blob.type || MIME_BY_EXT[ext] || 'application/octet-stream',
      'Cache-Control': isPrivate ? 'private, max-age=300' : 'public, max-age=86400',
    },
  })
}
