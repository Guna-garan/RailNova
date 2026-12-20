import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

/** A QR code with a text description, drawn on white so scanners can read it in dark mode too. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let current = true
    QRCode.toString(value, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' })
      .then((s) => { if (current) setSvg(s) })
      .catch(() => { if (current) setSvg('') })
    return () => { current = false }
  }, [value])
  return (
    <div role="img" aria-label={label} className="inline-block rounded-2xl bg-white p-3 [&>svg]:h-60 [&>svg]:w-60" dangerouslySetInnerHTML={{ __html: svg }} />
  )
}
