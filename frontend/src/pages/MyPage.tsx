import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import type { Certificate, MyContribution } from '../api'
import { formatDate, formatDateTime, formatUsdc, shortAddress } from '../lib/format'
import { connectWallet, hasWallet, signNonce } from '../lib/wallet'
import {
  Card,
  EmptyNote,
  ErrorNote,
  NoticeBanner,
  Spinner,
  StatusBadge,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../components/ui'
import { useAuth } from '../store/auth'

export default function MyPage() {
  const { user, refreshUser, clearSession } = useAuth()
  const navigate = useNavigate()
  const [contributions, setContributions] = useState<MyContribution[] | null>(null)
  const [certificates, setCertificates] = useState<Certificate[] | null>(null)
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!user) {
      navigate('/login', { state: { from: '/me' } })
      return
    }
    setName(user.name)
    setBio(user.bio ?? '')
    let alive = true
    api
      .getMyContributions()
      .then((list) => {
        if (alive) setContributions(list)
      })
      .catch((e: Error) => {
        if (alive) {
          setContributions([])
          setError(e.message)
        }
      })
    api
      .getMyCertificates()
      .then((list) => {
        if (alive) setCertificates(list)
      })
      .catch((e: Error) => {
        if (alive) {
          setCertificates([])
          setError(e.message)
        }
      })
    return () => {
      alive = false
    }
  }, [user, navigate])

  if (!user) return null

  async function handleSave() {
    setSaving(true)
    setError(null)
    try {
      await api.updateMe({ name: name.trim(), bio: bio.trim() })
      await refreshUser()
      setEditing(false)
      setNotice('프로필이 저장되었습니다.')
    } catch (e) {
      setError(e instanceof Error ? e.message : '프로필 저장에 실패했습니다.')
    } finally {
      setSaving(false)
    }
  }

  async function handleConnectWallet() {
    setConnecting(true)
    setError(null)
    setNotice(null)
    try {
      const walletAddress = await connectWallet()
      const nonce = await api.walletNonce(walletAddress)
      const signature = await signNonce(nonce)
      await api.walletConnect(walletAddress, signature, nonce)
      await refreshUser()
      setNotice('지갑이 연결되었습니다. 이제 주문을 열 수 있습니다.')
    } catch (e) {
      setError(e instanceof Error ? e.message : '지갑 연결에 실패했습니다.')
    } finally {
      setConnecting(false)
    }
  }

  async function handleWithdraw() {
    if (!window.confirm('정말 탈퇴할까요? 입금 내역은 익명화되고 되돌릴 수 없습니다.')) return
    setWithdrawing(true)
    setError(null)
    try {
      await api.withdraw()
      clearSession()
      navigate('/')
    } catch (e) {
      setError(e instanceof Error ? e.message : '탈퇴에 실패했습니다.')
    } finally {
      setWithdrawing(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-line pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-ink">마이페이지</h1>
      </div>

      {error && <ErrorNote message={error} />}
      {notice && <NoticeBanner message={notice} />}

      <Card className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-base font-semibold text-ink">프로필</h2>
          {!editing && (
            <button onClick={() => setEditing(true)} className={`${buttonSecondaryClass} px-3 py-1.5 text-xs`}>
              수정
            </button>
          )}
        </div>
        {editing ? (
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-ink">이름</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${inputClass} mt-1.5`}
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">소개 (200자 이내)</span>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={200}
                rows={3}
                className={`${inputClass} mt-1.5 resize-none`}
              />
            </label>
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving || !name.trim()}
                className={`${buttonPrimaryClass} py-2`}
              >
                {saving ? '저장 중…' : '저장'}
              </button>
              <button
                onClick={() => {
                  setEditing(false)
                  setName(user.name)
                  setBio(user.bio ?? '')
                }}
                className={buttonSecondaryClass}
              >
                취소
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-1">
            <p className="text-lg font-bold text-ink">{user.name}</p>
            <p className="text-sm text-mute">{user.email}</p>
            {user.bio && <p className="pt-1.5 text-sm leading-relaxed text-mute">{user.bio}</p>}
          </div>
        )}
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-ink">Solana 지갑</h2>
        {user.walletAddress ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="rounded-control border border-line bg-raised px-3 py-1.5 font-mono text-sm text-ink">
              {shortAddress(user.walletAddress, 6)}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              연결됨
            </span>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-sm leading-relaxed text-mute">
              주문을 열려면 지갑 연결이 필요합니다. 서명으로 소유권만 증명하며, 자금 접근 권한은 없습니다.
            </p>
            <button
              onClick={handleConnectWallet}
              disabled={connecting || !hasWallet()}
              className={buttonPrimaryClass}
            >
              {connecting ? '서명 대기 중…' : '지갑 연결하기'}
            </button>
            {!hasWallet() && (
              <p className="text-xs text-faint">Phantom 등 Solana 지갑 확장이 설치되어 있지 않습니다.</p>
            )}
          </div>
        )}
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-ink">내 입금 내역</h2>
        <div className="mt-4">
          {contributions === null ? (
            <Spinner />
          ) : contributions.length === 0 ? (
            <EmptyNote message="아직 선금을 입금한 주문이 없습니다." />
          ) : (
            <div className="divide-y divide-line rounded-lg border border-line">
              {contributions.map((c, i) => (
                <Link
                  key={i}
                  to={`/campaign/${c.campaignId}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-raised/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{c.title}</p>
                    <p className="mt-0.5 text-xs text-faint tabular-nums">{formatDateTime(c.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-bold text-accent tabular-nums">{formatUsdc(c.amount)}</span>
                    <StatusBadge status={c.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-ink">입금 증서 (cNFT)</h2>
        <p className="mt-0.5 text-xs text-faint">주문 참여 증표 발행은 준비 중입니다</p>
        <div className="mt-4">
          {certificates === null ? (
            <Spinner />
          ) : certificates.length === 0 ? (
            <EmptyNote message="아직 발행된 증서가 없습니다." />
          ) : (
            <div className="divide-y divide-line rounded-lg border border-line">
              {certificates.map((c) => (
                <div key={c.mintAddress} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{c.campaignTitle}</p>
                    <p className="mt-0.5 font-mono text-xs text-faint">{shortAddress(c.mintAddress, 6)}</p>
                  </div>
                  <span className="text-xs text-mute tabular-nums">{formatDate(c.issuedAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="flex justify-end pt-2">
        <button
          onClick={handleWithdraw}
          disabled={withdrawing}
          className="text-sm font-medium text-faint underline-offset-2 transition-colors hover:text-danger hover:underline disabled:opacity-50"
        >
          {withdrawing ? '탈퇴 처리 중…' : '회원 탈퇴'}
        </button>
      </div>
    </div>
  )
}
