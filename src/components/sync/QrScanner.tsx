/**
 * Lecture d'un QR code avec la caméra arrière (dans l'appli : sur iPhone, l'appli installée
 * a ses propres données, distinctes de Safari). Le décodeur est chargé à la demande.
 */
import { useEffect, useRef, useState } from 'react'

export function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const done = useRef(false)

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer: number | undefined
    let cancelled = false
    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Caméra indisponible sur cet appareil.')
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        if (cancelled) return
        const v = video.current!
        v.srcObject = stream
        await v.play()
        const { default: jsQR } = await import('jsqr')
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!
        const tick = () => {
          if (cancelled || done.current) return
          if (v.videoWidth) {
            const scale = Math.min(1, 640 / v.videoWidth)
            canvas.width = v.videoWidth * scale
            canvas.height = v.videoHeight * scale
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
            if (code?.data) {
              done.current = true
              onResult(code.data)
              return
            }
          }
          timer = window.setTimeout(tick, 150)
        }
        tick()
      } catch (e) {
        const name = (e as Error).name
        setError(
          name === 'NotAllowedError'
            ? "Accès à la caméra refusé. Autorisez-le dans les réglages de l'iPhone, ou utilisez la phrase de récupération."
            : name === 'NotFoundError' || name === 'OverconstrainedError'
              ? 'Aucune caméra trouvée sur cet appareil. Utilisez la phrase de récupération.'
              : name === 'NotReadableError'
                ? 'La caméra est utilisée par une autre application. Fermez-la puis réessayez.'
                : 'Caméra indisponible. Utilisez la phrase de récupération.',
        )
      }
    })()
    return () => {
      cancelled = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [onResult])

  return (
    <div className="scanner">
      {error ? (
        <p className="form-error">{error}</p>
      ) : (
        <>
          <video ref={video} playsInline muted className="scanner-video" />
          <span className="scanner-frame" aria-hidden="true" />
        </>
      )}
    </div>
  )
}
