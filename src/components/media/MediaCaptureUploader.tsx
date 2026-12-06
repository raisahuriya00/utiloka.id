'use client'
// src/components/media/MediaCaptureUploader.tsx
// Reusable media uploader supporting device gallery, direct camera snapshot, and in-app video recording.
import { useState, useRef, useEffect } from 'react'
import { Camera, Video, Upload, Trash2, X, StopCircle, Circle, AlertCircle } from 'lucide-react'
import Button from '@/components/ui/Button'
import type { EvidenceMediaItem } from '@/lib/types'

interface MediaCaptureUploaderProps {
  bucket: 'listing-images' | 'transaction-evidence' | 'dispute-evidence'
  transactionId?: string
  value: EvidenceMediaItem[]
  onChange: (items: EvidenceMediaItem[]) => void
  maxItems?: number
  allowVideo?: boolean
  label?: string
  helperText?: string
}

export default function MediaCaptureUploader({
  bucket,
  transactionId,
  value,
  onChange,
  maxItems = 6,
  allowVideo = true,
  label = 'Photos & Video Documentation',
  helperText = 'Upload from gallery, snap a live photo, or record a short video. Images max 5MB, videos max 25MB.',
}: MediaCaptureUploaderProps) {
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const cameraFileRef = useRef<HTMLInputElement>(null)
  const videoFileRef = useRef<HTMLInputElement>(null)

  const liveVideoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [cameraMode, setCameraMode] = useState<'photo' | 'video' | null>(null)
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)

  const stopCameraStream = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setRecording(false)
    setRecordSeconds(0)
    setCameraMode(null)
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
      }
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  const uploadSingleFile = async (file: File): Promise<EvidenceMediaItem | null> => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('bucket', bucket)
    if (transactionId) formData.append('transactionId', transactionId)

    const res = await fetch('/api/storage/upload', {
      method: 'POST',
      body: formData,
    })
    const json = await res.json()
    if (!res.ok) {
      throw new Error(json.error || 'Upload failed')
    }
    return {
      url: json.url,
      media_type: json.media_type === 'video' ? 'video' : 'image',
    }
  }

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setError('')
    const remaining = maxItems - value.length
    if (remaining <= 0) {
      setError(`Maximum ${maxItems} files allowed.`)
      return
    }
    const chosen = Array.from(files).slice(0, remaining)
    setUploading(true)
    try {
      const uploaded: EvidenceMediaItem[] = []
      for (const file of chosen) {
        const item = await uploadSingleFile(file)
        if (item) uploaded.push(item)
      }
      if (uploaded.length > 0) {
        onChange([...value, ...uploaded])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload media')
    } finally {
      setUploading(false)
    }
  }

  const openLiveCamera = async (mode: 'photo' | 'video') => {
    setError('')
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      // Fallback to native device capture input on unsupported browsers
      if (mode === 'photo') cameraFileRef.current?.click()
      else videoFileRef.current?.click()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: mode === 'video',
      })
      streamRef.current = stream
      setCameraMode(mode)
      setTimeout(() => {
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream
          liveVideoRef.current.play().catch(() => {})
        }
      }, 60)
    } catch {
      // Permission denied or no webcam — fall back cleanly to native capture/file picker
      if (mode === 'photo') cameraFileRef.current?.click()
      else videoFileRef.current?.click()
    }
  }

  const capturePhoto = async () => {
    if (!liveVideoRef.current) return
    const video = liveVideoRef.current
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(
      async (blob) => {
        if (!blob) return
        const file = new File([blob], `camera-photo-${Date.now()}.jpg`, { type: 'image/jpeg' })
        stopCameraStream()
        setUploading(true)
        try {
          const item = await uploadSingleFile(file)
          if (item) onChange([...value, item])
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to upload captured photo')
        } finally {
          setUploading(false)
        }
      },
      'image/jpeg',
      0.88
    )
  }

  const startVideoRecording = () => {
    if (!streamRef.current) return
    chunksRef.current = []
    const mimeType = MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : 'video/mp4'
    const recorder = new MediaRecorder(streamRef.current, { mimeType })
    recorderRef.current = recorder

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
    }

    recorder.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: mimeType })
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
      const file = new File([blob], `recorded-video-${Date.now()}.${ext}`, { type: mimeType })
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
      setCameraMode(null)
      setRecording(false)
      setRecordSeconds(0)
      if (file.size > 0) {
        setUploading(true)
        try {
          const item = await uploadSingleFile(file)
          if (item) onChange([...value, item])
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to upload recorded video')
        } finally {
          setUploading(false)
        }
      }
    }

    recorder.start(500)
    setRecording(true)
    setRecordSeconds(0)
    timerRef.current = setInterval(() => {
      setRecordSeconds((s) => {
        if (s >= 45) {
          stopVideoRecording()
          return 45
        }
        return s + 1
      })
    }, 1000)
  }

  const stopVideoRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
  }

  const removeItem = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx))
  }

  return (
    <div className="space-y-3">
      {label && (
        <div>
          <p className="text-sm font-medium text-[#252A36]">{label}</p>
          {helperText && <p className="text-xs text-[#5E6472] mt-0.5">{helperText}</p>}
        </div>
      )}

      {/* Action buttons */}
      {value.length < maxItems && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => galleryInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload from Gallery
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => openLiveCamera('photo')}
          >
            <Camera className="h-3.5 w-3.5" />
            Take Photo
          </Button>
          {allowVideo && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => openLiveCamera('video')}
            >
              <Video className="h-3.5 w-3.5" />
              Record Video
            </Button>
          )}
        </div>
      )}

      {/* Hidden inputs */}
      <input
        ref={galleryInputRef}
        type="file"
        accept={allowVideo ? 'image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/webp'}
        multiple
        onChange={(e) => {
          handleFilesSelected(e.target.files)
          e.target.value = ''
        }}
        className="hidden"
      />
      <input
        ref={cameraFileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          handleFilesSelected(e.target.files)
          e.target.value = ''
        }}
        className="hidden"
      />
      <input
        ref={videoFileRef}
        type="file"
        accept="video/*"
        capture="environment"
        onChange={(e) => {
          handleFilesSelected(e.target.files)
          e.target.value = ''
        }}
        className="hidden"
      />

      {uploading && (
        <p className="text-xs text-[#3049C7] font-medium">Uploading media file...</p>
      )}

      {error && (
        <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Media Preview Grid */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
          {value.map((item, idx) => (
            <div
              key={`${item.url}-${idx}`}
              className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E5DDD0] bg-[#EFE9DE] group"
            >
              {item.media_type === 'video' ? (
                <video
                  src={item.url}
                  controls
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={item.url}
                  alt={`Uploaded media ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="absolute top-1.5 right-1.5 bg-[#252A36]/80 hover:bg-[#D94E34] text-white rounded-md p-1 transition-colors"
                title="Remove file"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <span className="absolute bottom-1.5 left-1.5 text-[10px] font-semibold uppercase bg-[#252A36]/75 text-white px-1.5 py-0.5 rounded">
                {item.media_type}
              </span>
            </div>
          ))}
        </div>
      )}

      <p className="text-[11px] text-[#7A7E89]">
        Note: Camera captures and timestamps record what participants submit for mutual reference and do not guarantee photo authenticity.
      </p>

      {/* Live Camera / Video Modal */}
      {cameraMode && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full overflow-hidden border border-[#E5DDD0]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5DDD0]">
              <h4 className="font-heading font-semibold text-sm text-[#252A36]">
                {cameraMode === 'photo' ? 'Capture Item Photo' : 'Record Condition Video'}
              </h4>
              <button type="button" onClick={stopCameraStream} className="text-[#5E6472] hover:text-[#252A36]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-black aspect-video relative">
              <video ref={liveVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
              {recording && (
                <div className="absolute top-3 left-3 bg-[#D94E34] text-white text-xs font-semibold px-2.5 py-1 rounded-md flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  REC {recordSeconds}s / 45s
                </div>
              )}
            </div>
            <div className="p-4 flex items-center justify-end gap-2 bg-[#F7F1E7]">
              <Button type="button" variant="outline" size="sm" onClick={stopCameraStream}>
                Cancel
              </Button>
              {cameraMode === 'photo' ? (
                <Button type="button" size="sm" onClick={capturePhoto}>
                  <Camera className="h-4 w-4" /> Snap Photo
                </Button>
              ) : recording ? (
                <Button type="button" variant="danger" size="sm" onClick={stopVideoRecording}>
                  <StopCircle className="h-4 w-4" /> Stop &amp; Save
                </Button>
              ) : (
                <Button type="button" size="sm" onClick={startVideoRecording}>
                  <Circle className="h-4 w-4 fill-current" /> Start Recording
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
