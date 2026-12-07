import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { API_MODE } from '../api'
import { Card, ErrorNote, buttonPrimaryClass, buttonSecondaryClass, inputClass } from '../components/ui'
import { useAuth } from '../store/auth'

export default function LoginPage() {
  const { login, loginWithWallet } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState(API_MODE === 'mock' ? 'fan@example.com' : '')
  const [password, setPassword] = useState(API_MODE === 'mock' ? 'thisispassword' : '')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [walletSubmitting, setWalletSubmitting] = useState(false)

  function goBack() {
    const from = (location.state as { from?: string } | null)?.from
    navigate(from ?? '/')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
      goBack()
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleWalletLogin() {
    setError(null)
    setWalletSubmitting(true)
    try {
      await loginWithWallet()
      goBack()
    } catch (err) {
      setError(err instanceof Error ? err.message : '지갑 로그인에 실패했습니다.')
    } finally {
      setWalletSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-sm space-y-6 pt-4 sm:pt-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-ink">로그인</h1>
        {API_MODE === 'mock' && (
          <p className="mt-1.5 text-sm text-mute">데모 계정이 미리 입력되어 있습니다</p>
        )}
      </div>

      {error && <ErrorNote message={error} />}

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="이메일"
            className={inputClass}
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호"
            className={inputClass}
          />
          <button type="submit" disabled={submitting} className={`${buttonPrimaryClass} w-full py-2.5`}>
            {submitting ? '로그인 중…' : '로그인'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-faint">
          <span className="h-px flex-1 bg-line" />
          또는
          <span className="h-px flex-1 bg-line" />
        </div>

        <button
          onClick={handleWalletLogin}
          disabled={walletSubmitting}
          className={`${buttonSecondaryClass} w-full gap-2 py-2.5 font-semibold`}
        >
          <svg className="h-4 w-4 text-mute" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <rect x="2.75" y="4.75" width="14.5" height="10.5" rx="2.25" stroke="currentColor" strokeWidth="1.5" />
            <path d="M13 10H17.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="13" cy="10" r="1" fill="currentColor" />
          </svg>
          {walletSubmitting ? '서명 대기 중…' : 'Solana 지갑으로 로그인'}
        </button>
        <p className="mt-2.5 text-center text-xs text-faint">
          마이페이지에서 지갑을 연결해둔 계정만 가능합니다
        </p>
      </Card>

      <p className="text-center text-sm text-mute">
        처음이신가요?{' '}
        <Link to="/signup" className="font-semibold text-primary underline-offset-2 hover:underline">
          회원가입
        </Link>
      </p>
    </div>
  )
}
