export interface AITutorAvatarProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number
  className?: string
  showStatus?: boolean
  isOnline?: boolean
}

export function AITutorAvatar({
  size = 'md',
  className = '',
  showStatus = false,
  isOnline = true,
}: AITutorAvatarProps) {
  const sizeMap: Record<string, number> = {
    xs: 18,
    sm: 24,
    md: 32,
    lg: 40,
    xl: 48,
  }

  const dimension = typeof size === 'number' ? size : (sizeMap[size] ?? 32)
  const statusSize = Math.max(5, Math.round(dimension * 0.24))

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full select-none ${className}`}
      style={{
        width: dimension,
        height: dimension,
      }}
    >
      {/* Outer Round Mask with Crisp Robot Vector Icon */}
      <div
        className="w-full h-full rounded-full flex items-center justify-center border transition-all shadow-xs overflow-hidden"
        style={{
          backgroundColor: 'rgb(var(--bg-brand-primary))',
          borderColor: 'rgb(var(--border-brand))',
          color: 'rgb(var(--text-on-brand))',
        }}
      >
        <svg viewBox="0 0 100 100" className="w-[72%] h-[72%] overflow-visible" aria-hidden="true">
          {/* Antenna */}
          <circle cx="50" cy="12" r="5.5" fill="currentColor" />
          <rect x="47.5" y="16" width="5" height="11" rx="2.5" fill="currentColor" />

          {/* Side Ears / Headphone Accents */}
          <rect x="13" y="44" width="7" height="20" rx="3.5" fill="currentColor" opacity="0.85" />
          <rect x="80" y="44" width="7" height="20" rx="3.5" fill="currentColor" opacity="0.85" />

          {/* Main Head Chassis */}
          <rect x="20" y="27" width="60" height="54" rx="27" fill="currentColor" />

          {/* Dark High-Contrast Visor Display */}
          <rect x="28" y="37" width="44" height="34" rx="14" fill="rgb(var(--bg-canvas))" />

          {/* Friendly Glowing Robot Eyes */}
          <ellipse cx="40" cy="53" rx="4.5" ry="6" fill="rgb(var(--text-brand))" />
          <ellipse cx="60" cy="53" rx="4.5" ry="6" fill="rgb(var(--text-brand))" />

          {/* Eye Sparkle Highlights */}
          <circle cx="41.5" cy="51" r="1.5" fill="rgb(var(--text-on-brand))" />
          <circle cx="61.5" cy="51" r="1.5" fill="rgb(var(--text-on-brand))" />
        </svg>
      </div>

      {/* Online Status Dot */}
      {showStatus && (
        <span
          className="absolute bottom-0 right-0 rounded-full border-2 transition-all shadow-xs"
          style={{
            width: statusSize,
            height: statusSize,
            backgroundColor: isOnline
              ? 'rgb(var(--mastery-mastered))'
              : 'rgb(var(--text-tertiary))',
            borderColor: 'rgb(var(--bg-surface))',
          }}
          title={isOnline ? 'AI Tutor Online' : 'AI Tutor Offline'}
        />
      )}
    </div>
  )
}
