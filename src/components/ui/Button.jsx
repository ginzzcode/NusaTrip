import { Link } from 'react-router-dom'

const base =
  'pressable inline-flex select-none items-center justify-center gap-2 font-semibold disabled:cursor-not-allowed disabled:opacity-60'

const sizes = {
  md: 'min-h-[46px] px-5 text-[0.9rem]',
  sm: 'min-h-[44px] px-4 text-[0.83rem]',
  lg: 'min-h-[52px] px-6 text-[0.95rem]',
}

const variants = {
  primary: 'bg-ocean/15 text-ocean hover:bg-ocean/25',
  accent: 'bg-action text-canvas hover:bg-action-hover',
  amber: 'bg-action text-canvas shadow-soft hover:bg-action-hover',
  outline: 'border border-ocean/45 text-ocean hover:border-ocean hover:bg-ice',
  ghost: 'text-body hover:bg-ice hover:text-navy',
  light: 'bg-navy text-canvas shadow-soft hover:bg-body',
  lightOutline: 'border border-line text-ocean hover:border-ocean hover:bg-ice',
}

/**
 * Satu tombol untuk semua bentuk aksi: tautan internal, tautan eksternal,
 * atau tombol. Accent dan amber adalah aksi utama layar (amber pekat dengan
 * teks charcoal); primary untuk aksi pendukung.
 */
export default function Button({
  to,
  href,
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}) {
  const classes = `rounded-btn ${base} ${sizes[size] ?? sizes.md} ${variants[variant] ?? variants.primary} ${className}`

  if (to) {
    return (
      <Link to={to} className={classes} viewTransition {...rest}>
        {children}
      </Link>
    )
  }

  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    )
  }

  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  )
}
