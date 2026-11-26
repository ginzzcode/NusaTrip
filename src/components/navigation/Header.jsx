import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X, User, LogOut, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth'
import { isAdminUser, safeAvatarUrl } from '../../lib/authHelpers'
import Button from '../ui/Button'

const links = [
  { to: '/jelajah', label: 'Jelajahi', ariaLabel: 'Jelajah Indonesia' },
  { to: '/perjalanan', label: 'Perjalanan saya' },
  { to: '/tentang-kami', label: 'Tentang kami' },
]

function Wordmark() {
  return (
    <span className="flex items-baseline gap-2">
      <span className="font-display text-[1.3rem] leading-none tracking-tight text-ivory decoration-action decoration-[3px] underline underline-offset-4">
        NusaTrip
      </span>
      <span className="rounded-control border border-action/40 bg-action/10 px-1.5 py-0.5 text-[0.6rem] font-bold tracking-[0.08em] text-ocean">
        AI
      </span>
    </span>
  )
}

export default function Header() {
  const [openPath, setOpenPath] = useState(null)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('')
  const location = useLocation()
  const open = openPath === location.pathname
  const isHome = location.pathname === '/'
  const { user, signOut } = useAuth()
  const isAdmin = isAdminUser(user)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setOpenPath(null)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  const linkClass = ({ isActive }) =>
    `nav-link inline-flex min-h-[44px] items-center whitespace-nowrap rounded-btn px-3.5 text-[0.88rem] font-medium transition-colors duration-180 ease-natural ${
      isActive
        ? 'bg-action/12 text-ocean'
        : 'text-body hover:bg-ice hover:text-navy'
    }`

  const userDisplayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'Traveler'

  const avatarUrl = safeAvatarUrl(
    user?.user_metadata?.avatar_url || user?.user_metadata?.picture
  )
  const showAvatar = Boolean(avatarUrl && avatarUrl !== failedAvatarUrl)

  return (
    <header className="site-header sticky top-0 z-40 border-b border-line bg-canvas transition-colors duration-180">
      <div className="shell flex items-center justify-between gap-4 py-3">
        <Link
          to="/"
          aria-label="NusaTrip AI, kembali ke beranda"
          className="inline-flex min-h-[44px] items-center rounded-pill"
        >
          <Wordmark />
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Navigasi utama" className="hidden lg:block">
          <ul className="flex items-center gap-1.5">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  aria-label={link.ariaLabel || link.label}
                  className={linkClass}
                  viewTransition
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Action Controls & Auth Status */}
        <div className="flex items-center gap-2.5">
          {!isHome ? (
            <Button
              to={user ? '/rencana' : '/login?returnTo=/rencana'}
              state={{ freshPlan: true }}
              size="sm"
              variant="outline"
              className="hidden whitespace-nowrap lg:inline-flex"
            >
              {user ? 'Mulai susun rencana' : 'Login terlebih dahulu'}
            </Button>
          ) : null}

          {/* User Auth Display */}
          {user ? (
            <div className="hidden lg:flex items-center gap-2 pl-1">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-ice px-3 py-1.5 text-xs text-navy">
                {showAvatar ? (
                  <img
                    src={avatarUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    className="h-4 w-4 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <User aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
                )}
                <span className="max-w-[120px] truncate">{userDisplayName}</span>
              </span>
              {isAdmin ? (
                <Link
                  to="/admin"
                  className="pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-btn border border-ocean/40 bg-ice px-3 text-xs font-semibold text-ocean hover:border-ocean hover:text-navy"
                  title="Panel Admin"
                >
                  <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => signOut()}
                className="pressable inline-flex h-11 w-11 items-center justify-center rounded-btn border border-line bg-paper text-muted hover:bg-ice hover:text-navy"
                title="Keluar"
                aria-label="Keluar dari akun"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="pressable hidden lg:inline-flex min-h-[44px] items-center rounded-btn border border-line bg-paper px-5 text-xs font-semibold text-ocean hover:border-ocean hover:bg-ice"
            >
              Masuk
            </Link>
          )}

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            id="tombol-nav"
            onClick={() => setOpenPath((prev) => (prev === location.pathname ? null : location.pathname))}
            aria-expanded={open}
            aria-controls="nav-ponsel"
            className="pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-btn border border-line bg-paper text-navy hover:border-ocean lg:hidden"
          >
            <span className="sr-only">{open ? 'Tutup menu' : 'Buka menu'}</span>
            {open ? (
              <X aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
            ) : (
              <Menu aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {open ? (
        <nav
          id="nav-ponsel"
          aria-label="Navigasi ponsel"
            className="drawer-scroll max-h-[calc(100dvh-64px)] animate-menu-in overflow-y-auto border-t border-line bg-canvas text-navy lg:hidden"
        >
          <ul className="shell flex flex-col gap-1.5 py-4">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  aria-label={link.ariaLabel || link.label}
                  className={({ isActive }) =>
                    `flex min-h-[48px] items-center rounded-btn px-3.5 text-[0.98rem] transition-colors duration-180 ${
                      isActive
                        ? 'bg-action/12 font-semibold text-ocean'
                        : 'text-body hover:bg-ice hover:text-navy'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}

            {isAdmin ? (
              <li>
                <NavLink
                  to="/admin"
                  onClick={() => setOpenPath(null)}
                  className={({ isActive }) =>
                    `flex min-h-[48px] items-center gap-2 rounded-btn px-3.5 text-[0.98rem] transition-colors duration-180 ${
                      isActive ? 'bg-action/12 font-semibold text-ocean' : 'text-body hover:bg-ice hover:text-navy'
                    }`
                  }
                >
                  <ShieldCheck aria-hidden="true" className="h-4 w-4 text-ocean" />
                  <span>Panel Admin</span>
                </NavLink>
              </li>
            ) : null}

            {/* Mobile Auth Option */}
            <li className="pt-2 border-t border-line">
              {user ? (
                <div className="flex items-center justify-between p-2">
                  <div className="flex items-center gap-2">
                    {showAvatar ? (
                      <img
                        src={avatarUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={() => setFailedAvatarUrl(avatarUrl)}
                        className="h-5 w-5 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <User aria-hidden="true" className="h-4 w-4 text-ocean" />
                    )}
                    <span className="text-xs text-navy truncate">{userDisplayName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      signOut()
                      setOpenPath(null)
                    }}
                    className="min-h-11 rounded-btn border border-line bg-paper px-3 py-1.5 text-xs text-body hover:text-ocean"
                  >
                    Keluar
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="flex min-h-[44px] items-center justify-center rounded-btn border border-line bg-paper text-sm font-medium text-ocean hover:bg-ice"
                >
                  Masuk ke Akun
                </Link>
              )}
            </li>

            {!isHome ? (
              <li className="pt-2">
                <Button
                  to={user ? '/rencana' : '/login?returnTo=/rencana'}
                  state={{ freshPlan: true }}
                  variant="outline"
                  className="w-full"
                >
                  {user ? 'Mulai susun rencana' : 'Login terlebih dahulu'}
                </Button>
              </li>
            ) : null}
          </ul>
        </nav>
      ) : null}
    </header>
  )
}
