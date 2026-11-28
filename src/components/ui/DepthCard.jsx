import { useCallback, useRef } from 'react'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'

/**
 * Interactive 3D depth card with dynamic light sheen & tilt on hover,
 * matching `[data-depth-card]` in the NusaTrip UI reference.
 */
export default function DepthCard({
  as = 'div',
  variant = 'card',
  reveal = false,
  className = '',
  style,
  children,
  onPointerMove,
  onPointerLeave,
  ...rest
}) {
  const Tag = as
  const ref = useRef(null)
  const { reduceMotion } = useMotionPreferences()

  const variantClass =
    variant === 'cream'
      ? 'card-cream'
      : variant === 'plain'
        ? 'depth-card'
        : 'card'

  const revealAttr = reveal === true ? '' : typeof reveal === 'string' && reveal ? reveal : undefined

  const handlePointerMove = useCallback(
    (event) => {
      onPointerMove?.(event)
      if (reduceMotion || event.pointerType === 'touch') return
      if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return
      const card = ref.current
      if (!card) return
      const rect = card.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      card.style.setProperty('--mx', `${x}px`)
      card.style.setProperty('--my', `${y}px`)
      if (rect.height > 480) return
      const rx = ((y / rect.height) - 0.5) * -7
      const ry = ((x / rect.width) - 0.5) * 7
      card.style.transform = `perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-5px)`
    },
    [onPointerMove, reduceMotion],
  )

  const handlePointerLeave = useCallback(
    (event) => {
      onPointerLeave?.(event)
      const card = ref.current
      if (!card) return
      card.style.transform = 'perspective(950px) rotateX(0deg) rotateY(0deg) translateY(0px)'
    },
    [onPointerLeave],
  )

  return (
    <Tag
      ref={ref}
      data-depth-card=""
      data-scroll-reveal={revealAttr}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`${variantClass} ${className}`.trim()}
      style={style}
      {...rest}
    >
      {children}
    </Tag>
  )
}
