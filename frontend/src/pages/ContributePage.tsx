import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { api } from '../api'
import type { CampaignDetail, PayQr, Tier } from '../api'
import { formatUsdc, toRawUnits } from '../lib/format'
import { Card, ErrorNote, Spinner, TxLink, buttonPrimaryClass } from '../components/ui'
import { useAuth } from '../store/auth'

const presets = [10, 30, 50, 100]

type Step = 'amount' | 'qr' | 'done'

export default function ContributePage() {
  const { id } = useParams()
  const campaignId = Number(id)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const tierId = searchParams.get('tier') ? Number(searchParams.get('tier')) : undefined
  const { user } = useAuth()
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null)
  const [tier, setTier] = useState<Tier | null>(null)
  const [tierLoading, setTierLoading] = useState(tierId !== undefined)
  const [amount, setAmount] = useState('30')
  const [step, setStep] = useState<Step>('amount')
  const [pay, setPay] = useState<PayQr | null>(null)
  const [txSignature, setTxSignature] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!user) {
      navigate('/login', { state: { from: `/campaign/${campaignId}/contribute` } })
      return
    }
    let alive = true
    api
      .getCampaign(campaignId)
      .then((c) => {
        if (alive) setCampaign(c)
      })
      .catch((e: Error) => {
        if (alive) setError(e.message)
      })
    if (tierId !== undefined) {
      setTierLoading(true)
      api
        .getTiers(campaignId)
        .then((tiers) => {
          if (alive) setTier(tiers.find((t) => t.tierId === tierId) ?? null)
        })
        .catch(() => void 0)
        .finally(() => {
          if (alive) setTierLoading(false)
        })
    }
    return () => {
      alive = false
    }
  }, [campaignId, tierId, user, navigate])

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [])

  const payAmountRaw = tier ? tier.price : toRawUnits(Number(amount))

  async function startPayment() {
    if (tierLoading) return
    if (!tier) {
      const usdc = Number(amount)
      if (!Number.isFinite(usdc) || usdc <= 0) {
        setError('올바른 금액을 입력해주세요.')
        return
      }
    }
    setError(null)
    setCreating(true)
    try {
      const result = tier
        ? await api.createPayQr(campaignId, null, tier.tierId)
        : await api.createPayQr(campaignId, toRawUnits(Number(amount)))
      setPay(result)
      setStep('qr')
      pollRef.current = setInterval(async () => {
        try {
          const status = await api.getPayStatus(result.reference)
          if (status.status === 'confirmed' && status.txSignature) {
            if (pollRef.current) clearInterval(pollRef.current)
            setTxSignature(status.txSignature)
            try {
              await api.recordContribution(result.reference, status.txSignature)
            } catch {
              void 0
            }
            setStep('done')
          }
        } catch {
          void 0
        }
      }, 2000)
    } catch (e) {
      setError(e instanceof Error ? e.message : '결제 요청에 실패했습니다.')
    } finally {
      setCreating(false)
    }
  }

  if (!campaign) {
    return error ? <ErrorNote message={error} /> : <Spinner label="주문 불러오는 중" />
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1.5">
        <Link
          to={`/campaign/${campaignId}`}
          className="inline-flex items-center text-sm font-medium text-mute transition-colors hover:text-ink"
        >
          ← {campaign.title}
        </Link>
        <h1 className="pt-1 text-2xl font-bold tracking-tight text-ink">선금 입금</h1>
        <p className="text-sm text-mute">
          USDC만 있으면 됩니다 — 네트워크 수수료는 서버가 대신 냅니다 (gasless)
        </p>
      </div>

      {error && <ErrorNote message={error} />}

      {step === 'amount' && (
        <Card className="space-y-5 p-5 sm:p-6">
          {tierLoading ? (
            <Spinner label="품목 불러오는 중" />
          ) : tier ? (
            <div className="rounded-lg border border-line bg-raised/60 p-4">
              <p className="text-sm font-semibold text-ink">{tier.title}</p>
              <p className="mt-1 text-2xl font-bold text-ink tabular-nums">{formatUsdc(tier.price)}</p>
              <ul className="mt-3 space-y-1 border-t border-line pt-2.5 text-xs text-mute">
                {tier.items.map((item, i) => (
                  <li key={i}>· {item}</li>
                ))}
              </ul>
              {tier.remaining !== null && (
                <p className="mt-2.5 text-xs font-medium text-faint tabular-nums">{tier.remaining}개 남음</p>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-4 gap-2">
                {presets.map((p) => {
                  const active = amount === String(p)
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setAmount(String(p))}
                      aria-pressed={active}
                      className={`rounded-control border py-2.5 text-sm font-semibold tabular-nums transition-colors ${
                        active
                          ? 'border-ink bg-ink text-white'
                          : 'border-line-strong bg-surface text-mute hover:bg-raised hover:text-ink'
                      }`}
                    >
                      {p}
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center gap-3 rounded-control border border-line-strong bg-surface px-4 py-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
                <input
                  type="number"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-transparent text-2xl font-bold text-ink tabular-nums outline-none"
                />
                <span className="rounded-badge bg-raised px-2 py-1 text-xs font-semibold text-mute">
                  USDC
                </span>
              </div>
            </>
          )}
          <button
            onClick={startPayment}
            disabled={creating || tierLoading}
            className={`${buttonPrimaryClass} w-full py-3`}
          >
            {creating ? 'QR 생성 중…' : 'Solana Pay QR 생성'}
          </button>
        </Card>
      )}

      {step === 'qr' && pay && (
        <Card className="space-y-5 p-6 text-center">
          <div className="mx-auto w-fit rounded-xl border border-line bg-white p-4 shadow-card">
            <QRCodeSVG value={pay.url} size={220} level="M" />
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-ink tabular-nums">
              {formatUsdc(pay.amount || payAmountRaw)}
            </p>
            {tier && <p className="mt-1 text-xs font-medium text-mute">{tier.title}</p>}
            <p className="mt-1.5 text-sm text-mute">지갑 앱으로 QR을 스캔해주세요</p>
          </div>
          <div className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-raised px-3.5 py-1.5 text-xs font-medium text-mute">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line-strong border-t-primary" />
            온체인 확정 대기 중
          </div>
          <a
            href={pay.url}
            className="block text-sm font-semibold text-primary underline-offset-2 hover:underline"
          >
            모바일이라면 지갑 앱으로 바로 열기
          </a>
        </Card>
      )}

      {step === 'done' && (
        <Card className="space-y-5 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-accent/25 bg-accent-soft text-xl font-bold text-accent">
            ✓
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight text-ink">입금 완료!</p>
            <p className="mt-1.5 text-sm text-mute tabular-nums">
              {formatUsdc(payAmountRaw)}가 에스크로에 입금됐습니다
            </p>
          </div>
          {txSignature && <TxLink signature={txSignature} full tone="primary" />}
          <Link to={`/campaign/${campaignId}`} className={`${buttonPrimaryClass} w-full py-3`}>
            주문으로 돌아가기
          </Link>
        </Card>
      )}
    </div>
  )
}
