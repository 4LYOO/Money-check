/** QR code dessiné en SVG (bibliothèque incluse dans l'appli, rien n'est chargé de l'extérieur). */
import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

export function QrCode({ text, size = 240 }: { text: string; size?: number }) {
  const { n, path } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(text)
    qr.make()
    const n = qr.getModuleCount()
    let path = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + 4},${r + 4}h1v1h-1z`
    return { n, path }
  }, [text])
  return (
    <svg className="qr" viewBox={`0 0 ${n + 8} ${n + 8}`} width={size} height={size} role="img" aria-label="QR code d'appairage" shapeRendering="crispEdges">
      <rect width={n + 8} height={n + 8} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
