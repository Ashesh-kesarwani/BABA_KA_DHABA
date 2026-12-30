'use client'

const MENU_BUBBLES = [
  { left: '8%', bottom: '10%', size: 6, delay: '0s', duration: '4.6s' },
  { left: '19%', bottom: '44%', size: 5, delay: '0.6s', duration: '4.2s' },
  { left: '29%', bottom: '22%', size: 8, delay: '0.3s', duration: '5.4s' },
  { left: '42%', bottom: '62%', size: 4, delay: '1.1s', duration: '4.5s' },
  { left: '54%', bottom: '32%', size: 7, delay: '0.5s', duration: '5.1s' },
  { left: '66%', bottom: '56%', size: 6, delay: '0.9s', duration: '4.8s' },
  { left: '76%', bottom: '16%', size: 9, delay: '0.2s', duration: '5.6s' },
  { left: '86%', bottom: '48%', size: 5, delay: '1.3s', duration: '4.4s' },
  { left: '92%', bottom: '72%', size: 6, delay: '0.4s', duration: '5.0s' },
  { left: '14%', bottom: '74%', size: 5, delay: '0.8s', duration: '4.7s' },
]

const MENU_WAVE_BACK =
  'M0,18 C120,2 240,34 360,18 C480,2 600,34 720,18 L720,44 L0,44 Z'

const MENU_WAVE_FRONT =
  'M0,22 C110,36 230,6 360,22 C490,38 610,6 720,22 L720,44 L0,44 Z'

const MENU_WAVE_CREST =
  'M0,22 C110,36 230,6 360,22 C490,38 610,6 720,22'

export function LiquidMenuBackdrop({ variant = 'drawer' }: { variant?: 'drawer' | 'dropdown' }) {
  const isDropdown = variant === 'dropdown'

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Glass sheen across upper edge */}
      <div
        className={
          isDropdown
            ? 'absolute inset-0 bg-gradient-to-b from-[#d87c32]/10 via-transparent to-transparent'
            : 'absolute inset-0 bg-gradient-to-b from-[#d87c32]/20 via-transparent to-transparent'
        }
      />

      {/* Rising liquid splash container */}
      <div
        className={
          isDropdown
            ? 'menu-liquid-fill-soft absolute inset-x-0 bottom-0 h-[72%]'
            : 'menu-liquid-fill absolute inset-x-0 bottom-0 h-[106%]'
        }
      >
        {/* Layered animated meniscus waves */}
        <div className={isDropdown ? 'relative h-7 w-full overflow-hidden' : 'relative h-10 w-full overflow-hidden'}>
          <div className="pour-wave-back absolute bottom-0 left-0 flex h-full w-[200%]">
            {[0, 1].map((idx) => (
              <svg
                key={idx}
                viewBox="0 0 720 44"
                preserveAspectRatio="none"
                className="h-full w-1/2 shrink-0"
              >
                <path
                  d={MENU_WAVE_BACK}
                  fill={isDropdown ? 'rgba(235, 148, 72, 0.24)' : 'rgba(240, 189, 123, 0.65)'}
                />
              </svg>
            ))}
          </div>

          <div className="pour-wave-front absolute bottom-0 left-0 flex h-full w-[200%]">
            {[0, 1].map((idx) => (
              <svg
                key={idx}
                viewBox="0 0 720 44"
                preserveAspectRatio="none"
                className="h-full w-1/2 shrink-0"
              >
                <path
                  d={MENU_WAVE_FRONT}
                  fill={isDropdown ? 'rgba(217, 119, 43, 0.18)' : '#c96a21'}
                />
                <path
                  d={MENU_WAVE_CREST}
                  fill="none"
                  stroke={isDropdown ? 'rgba(255, 240, 210, 0.5)' : 'rgba(255, 248, 232, 0.9)'}
                  strokeWidth={isDropdown ? '1.6' : '2.2'}
                />
              </svg>
            ))}
          </div>
        </div>

        {/* Liquid body gradient */}
        <div
          className={
            isDropdown
              ? 'relative -mt-px h-full w-full bg-gradient-to-b from-[#d9772b]/22 via-[#b85217]/18 to-[#7a2e0a]/22'
              : 'relative -mt-px h-full w-full bg-gradient-to-b from-[#c96a21] via-[#a54710] to-[#682406]'
          }
        >
          {/* Specular glass reflection streak */}
          <div className="menu-glass-glint pointer-events-none absolute inset-y-0 left-0 w-1/2" />

          {/* Floating specular white bubbles */}
          {MENU_BUBBLES.map((b, i) => (
            <span
              key={i}
              className="menu-liquid-bubble absolute rounded-full"
              style={{
                left: b.left,
                bottom: b.bottom,
                width: `${isDropdown ? Math.max(4, b.size - 2) : b.size}px`,
                height: `${isDropdown ? Math.max(4, b.size - 2) : b.size}px`,
                animationDelay: b.delay,
                animationDuration: b.duration,
                opacity: isDropdown ? 0.65 : 0.9,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
