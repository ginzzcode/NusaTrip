import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Compass, LogOut, Menu, Search, ShieldCheck, User, X } from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth'
import { isAdminUser, safeAvatarUrl } from '../../lib/authHelpers'

const links = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/jelajah', label: 'Jelajah', ariaLabel: 'Jelajah Indonesia' },
  { to: '/rencana', label: 'Rencana AI', state: { freshPlan: true } },
  { to: '/perjalanan', label: 'Perjalanan', ariaLabel: 'Perjalanan saya' },
  { to: '/tentang-kami', label: 'Tentang Kami' },
]

export default function Header() {
  const [openPath, setOpenPath] = useState(null)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('')
  const location = useLocation()
  const open = openPath === location.pathname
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
    <header className="navbar" data-ai-component="GlobalNavbar">
      <nav className="nav-left" aria-label="Navigasi utama">
        <ul>
          {links.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.end}
                state={link.state}
                aria-label={link.ariaLabel || link.label}
                className={({ isActive }) => (isActive ? 'active' : undefined)}
                viewTransition
              >
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <Link
        to="/"
        aria-label="NusaTrip AI, kembali ke beranda"
        className="nav-brand justify-self-start min-[981px]:justify-self-center"
      >
        NUSATRIP
      </Link>

      <div className="nav-right">
        <Link
          to="/jelajah"
          className="icon-circle-btn max-[480px]:hidden"
          title="Cari Destinasi"
          aria-label="Cari Destinasi"
        >
          <Search aria-hidden="true" className="h-4 w-4" />
        </Link>

        <Link
          to="/perjalanan"
          className="icon-circle-btn max-[480px]:hidden"
          title="Perjalanan Saya"
          aria-label="Perjalanan Saya"
        >
          <Compass aria-hidden="true" className="h-4 w-4" />
        </Link>

        {user ? (
          <div className="hidden min-[981px]:flex items-center gap-2">
            <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-pill border border-grullo/60 bg-white px-3 py-1 text-xs font-semibold text-cafe-noir shadow-hair">
              {showAvatar ? (
                <img
                  src={avatarUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setFailedAvatarUrl(avatarUrl)}
                  className="h-5 w-5 shrink-0 rounded-full object-cover"
                />
              ) : (
                <User aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
              )}
              <span className="max-w-[110px] truncate">{userDisplayName}</span>
            </span>

            {isAdmin ? (
              <Link
                to="/admin"
                className="btn btn-ebony btn-sm"
                title="Panel Admin"
              >
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Admin</span>
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => signOut()}
              className="icon-circle-btn"
              title="Keluar"
              aria-label="Keluar dari akun"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Link to="/login" className="btn btn-outline btn-sm hidden min-[981px]:inline-flex">
            <User aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Masuk</span>
          </Link>
        )}

        <button
          type="button"
          id="tombol-nav"
          onClick={() => setOpenPath((prev) => (prev === location.pathname ? null : location.pathname))}
          aria-expanded={open}
          aria-controls="nav-ponsel"
          aria-label={open ? 'Tutup menu' : 'Buka menu'}
          className="icon-circle-btn min-[981px]:hidden"
        >
          {open ? (
            <X aria-hidden="true" className="h-5 w-5" strokeWidth={1.85} />
          ) : (
            <Menu aria-hidden="true" className="h-5 w-5" strokeWidth={1.85} />
          )}
        </button>
      </div>

      {open ? (
        <nav
          id="nav-ponsel"
          aria-label="Navigasi ponsel"
          className="col-span-full mt-3 animate-menu-in rounded-[22px] border border-grullo/50 bg-white p-4 shadow-soft min-[981px]:hidden"
        >
          <ul className="flex flex-col gap-1.5">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  state={link.state}
                  aria-label={link.ariaLabel || link.label}
                  onClick={() => setOpenPath(null)}
                  className={({ isActive }) =>
                    `flex min-h-[46px] items-center rounded-pill px-4 text-[14.5px] transition-colors ${
                      isActive
                        ? 'bg-ebony/15 font-semibold text-cafe-noir'
                        : 'text-coffee hover:bg-old-lace hover:text-cafe-noir'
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
                    `flex min-h-[46px] items-center gap-2 rounded-pill px-4 text-[14.5px] transition-colors ${
                      isActive
                        ? 'bg-ebony/15 font-semibold text-cafe-noir'
                        : 'text-coffee hover:bg-old-lace hover:text-cafe-noir'
                    }`
                  }
                >
                  <ShieldCheck aria-hidden="true" className="h-4 w-4 text-ebony" />
                  <span>Panel Admin</span>
                </NavLink>
              </li>
            ) : null}

            <li className="mt-2 border-t border-grullo/35 pt-3">
              {user ? (
                <div className="flex items-center justify-between gap-3 px-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {showAvatar ? (
                      <img
                        src={avatarUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={() => setFailedAvatarUrl(avatarUrl)}
                        className="h-6 w-6 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <User aria-hidden="true" className="h-4 w-4 text-ebony" />
                    )}
                    <span className="truncate text-sm font-semibold text-cafe-noir">{userDisplayName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      signOut()
                      setOpenPath(null)
                    }}
                    className="btn btn-outline btn-sm"
                  >
                    Keluar
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setOpenPath(null)}
                  className="btn btn-ebony w-full"
                >
                  <User aria-hidden="true" className="h-4 w-4" />
                  <span>Masuk ke Akun</span>
                </Link>
              )}
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  )
}
