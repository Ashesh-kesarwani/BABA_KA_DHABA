const CARD_BUBBLES = [
  { left: '7%', top: '76%', size: 10, delay: '0s', duration: '6.6s' },
  { left: '18%', top: '86%', size: 6, delay: '1.5s', duration: '5.8s' },
  { left: '36%', top: '72%', size: 8, delay: '2.7s', duration: '7.1s' },
  { left: '54%', top: '84%', size: 7, delay: '0.8s', duration: '6.2s' },
  { left: '72%', top: '78%', size: 11, delay: '2.1s', duration: '7.4s' },
  { left: '88%', top: '88%', size: 6, delay: '1.1s', duration: '5.9s' },
  { left: '94%', top: '68%', size: 8, delay: '3.2s', duration: '6.7s' },
]

export function OrangeBubbles({ density = 'normal' }: { density?: 'subtle' | 'normal' }) {
  const list = density === 'subtle' ? CARD_BUBBLES.slice(0, 5) : CARD_BUBBLES

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
    >
      {list.map((b, i) => (
        <span
          key={i}
          className="pour-bubble-orange absolute rounded-full"
          style={{
            left: b.left,
            top: b.top,
            width: `${b.size}px`,
            height: `${b.size}px`,
            animationDelay: b.delay,
            animationDuration: b.duration,
          }}
        />
      ))}
    </div>
  )
}
