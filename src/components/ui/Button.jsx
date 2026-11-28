import { Link } from 'react-router-dom'

const sizes = {
  sm: 'btn-sm',
  md: '',
  lg: 'px-6 py-3.5 text-[14.5px]',
}

const variants = {
  primary: 'btn-ebony',
  ebony: 'btn-ebony',
  accent: 'btn-dark',
  amber: 'btn-dark',
  dark: 'btn-dark',
  outline: 'btn-outline',
  light: 'btn-ebony',
  lightOutline: 'btn-outline',
  ghost: 'bg-transparent text-coffee shadow-none hover:bg-ebony/10 hover:text-cafe-noir',
}

export default function Button({
  to,
  href,
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}) {
  const classes = `btn pressable ${variants[variant] ?? variants.primary} ${sizes[size] ?? ''} ${className}`.trim()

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
