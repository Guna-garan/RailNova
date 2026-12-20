/** Decorative side view of a passenger train at a platform. Colours are fixed so the train stays green in every theme. */
export function TrainIllustration() {
  return (
    <svg viewBox="0 0 560 240" className="h-auto w-full" aria-hidden="true" focusable="false">
      <rect x="0" y="196" width="560" height="44" fill="var(--c-raised)" />
      <rect x="0" y="190" width="560" height="8" fill="var(--c-line)" />
      <g className="train-arrive">
        <rect x="24" y="92" width="150" height="86" rx="12" fill="#2FA25B" />
        <rect x="182" y="92" width="150" height="86" rx="12" fill="#2FA25B" />
        <path d="M340 178V120q0-28 30-28h120q30 0 46 30l16 26v30z" fill="#2FA25B" />
        <rect x="24" y="146" width="150" height="8" fill="#B7F23B" />
        <rect x="182" y="146" width="150" height="8" fill="#B7F23B" />
        <path d="M340 150h192v-6H340z" fill="#B7F23B" />
        {[40, 84, 128, 198, 242, 286].map((x) => (
          <rect key={x} x={x} y="106" width="32" height="30" rx="6" fill="#0E1612" />
        ))}
        <path d="M380 106h66q12 0 20 14l6 16h-92z" fill="#0E1612" />
        <path d="M392 112h40l-10 18h-30z" fill="#fff" opacity=".12" />
        {[70, 140, 228, 298, 388, 468].map((x) => (
          <circle key={x} cx={x} cy="184" r="12" fill="#0E1612" stroke="#2C352E" strokeWidth="2" />
        ))}
        <circle cx="520" cy="156" r="5" fill="#FFF3C4" />
      </g>
      <rect x="520" y="60" width="6" height="130" fill="var(--c-muted)" />
      <rect x="494" y="52" width="58" height="22" rx="6" fill="var(--c-surface)" stroke="var(--c-line)" />
    </svg>
  )
}
