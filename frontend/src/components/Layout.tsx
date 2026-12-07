import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { API_MODE } from '../api'
import { useAuth } from '../store/auth'

function desktopNavClass({ isActive }: { isActive: boolean }): string {
  return `relative inline-flex items-center rounded-control px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
    isActive ? 'bg-primary-soft text-primary font-semibold' : 'text-mute hover:bg-raised hover:text-ink'
  }`
}

function mobileNavClass({ isActive }: { isActive: boolean }): string {
  return `relative flex-1 py-2.5 text-center text-sm font-medium transition-colors whitespace-nowrap ${
    isActive
      ? 'text-primary font-semibold after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary'
      : 'text-mute hover:text-ink'
  }`
}

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-5">
            <Link to="/" className="flex shrink-0 items-center gap-2.5 text-base font-bold tracking-tight text-ink">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink text-xs font-bold text-white">
                대
              </span>
              <span className="whitespace-nowrap">대조</span>
              <span className="hidden border-l border-line pl-2.5 text-xs font-medium text-mute lg:inline">
                (Daejo) 선적 증빙 에스크로
              </span>
            </Link>
            <nav aria-label="주요 메뉴" className="hidden items-center gap-1 md:flex">
              <NavLink to="/" end className={desktopNavClass}>
                주문
              </NavLink>
              <NavLink to="/dashboard" className={desktopNavClass}>
                개설자 대시보드
              </NavLink>
              <NavLink to="/vendors" className={desktopNavClass}>
                수출자
              </NavLink>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {API_MODE === 'mock' && (
              <span className="rounded-badge border border-warn/30 bg-warn-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-warn">
                MOCK
              </span>
            )}
            {user ? (
              <>
                <Link
                  to="/me"
                  className="max-w-[96px] truncate rounded-control px-2.5 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-raised sm:max-w-[160px]"
                >
                  {user.name}
                </Link>
                <button
                  onClick={handleLogout}
                  className="whitespace-nowrap rounded-control border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-mute transition-colors hover:bg-raised hover:text-ink sm:px-3 sm:text-sm"
                >
                  로그아웃
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="whitespace-nowrap rounded-control px-2.5 py-1.5 text-sm font-medium text-mute transition-colors hover:bg-raised hover:text-ink"
                >
                  로그인
                </Link>
                <Link
                  to="/signup"
                  className="whitespace-nowrap rounded-control bg-primary px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-primary-deep"
                >
                  시작하기
                </Link>
              </>
            )}
          </div>
        </div>
        <nav
          aria-label="모바일 주요 메뉴"
          className="flex border-t border-line bg-surface px-2 md:hidden"
        >
          <NavLink to="/" end className={mobileNavClass}>
            주문
          </NavLink>
          <NavLink to="/dashboard" className={mobileNavClass}>
            개설자 대시보드
          </NavLink>
          <NavLink to="/vendors" className={mobileNavClass}>
            수출자
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="border-t border-line bg-surface py-6 text-center text-xs text-faint">
        <div className="mx-auto max-w-5xl px-4">
          대조 (Daejo) — 선적 증빙 에스크로 · Solana Devnet · 부산 블록체인 해커톤 2026
        </div>
      </footer>
    </div>
  )
}
