import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import type {
  AgentDecision,
  BreakdownRow,
  CampaignDetail,
  CampaignProgress,
  ContributionList,
  QuoteItem,
  Settlement,
  Tier,
} from '../api'
import {
  formatDateTime,
  formatRemaining,
  formatUsdc,
  progressPercent,
  shortAddress,
} from '../lib/format'
import {
  AgentIcon,
  Card,
  EmptyNote,
  ErrorNote,
  ProgressBar,
  ProofBadge,
  ResultBadge,
  Spinner,
  StatTile,
  StatusBadge,
  TxLink,
  buttonPrimaryClass,
  metaFor,
} from '../components/ui'

export default function CampaignDetailPage() {
  const { id } = useParams()
  const campaignId = Number(id)
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null)
  const [progress, setProgress] = useState<CampaignProgress | null>(null)
  const [contributions, setContributions] = useState<ContributionList | null>(null)
  const [quotes, setQuotes] = useState<QuoteItem[] | null>(null)
  const [decisions, setDecisions] = useState<AgentDecision[] | null>(null)
  const [tiers, setTiers] = useState<Tier[] | null>(null)
  const [settlement, setSettlement] = useState<Settlement | null>(null)
  const [breakdown, setBreakdown] = useState<BreakdownRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    function load<T>(promise: Promise<T>, set: (value: T) => void) {
      promise
        .then((value) => {
          if (alive) set(value)
        })
        .catch((e: Error) => {
          if (alive) setError(e.message)
        })
    }
    load(api.getCampaign(campaignId), setCampaign)
    load(api.getCampaignStatus(campaignId), setProgress)
    load(api.getContributions(campaignId), setContributions)
    load(api.getQuotes(campaignId), setQuotes)
    load(api.getDecisions(campaignId), setDecisions)
    load(api.getTiers(campaignId), setTiers)
    load(api.getSettlement(campaignId), setSettlement)
    load(api.getBreakdown(campaignId), setBreakdown)
    return () => {
      alive = false
    }
  }, [campaignId])

  async function copyPda() {
    if (!campaign) return
    await navigator.clipboard.writeText(campaign.escrowPda)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (!campaign) {
    return error ? <ErrorNote message={error} /> : <Spinner label="주문 불러오는 중" />
  }

  const pct = progressPercent(campaign.raisedAmount, campaign.goalAmount)
  const funding = campaign.status === '모금중'
  const showBreakdown = campaign.status === '환불중' || campaign.status === '종료'

  return (
    <div className="space-y-6">
      {error && <ErrorNote message={error} />}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-badge border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-mute">
            {campaign.category}
          </span>
          <StatusBadge status={campaign.status} />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{campaign.title}</h1>
          <button
            onClick={copyPda}
            className="inline-flex items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 py-1.5 font-mono text-xs text-mute transition-colors hover:border-primary/40 hover:text-ink"
          >
            <span>escrow {shortAddress(campaign.escrowPda, 6)}</span>
            {copied ? (
              <span className="font-sans font-semibold text-accent">✓ 복사됨</span>
            ) : (
              <svg className="h-3.5 w-3.5 text-faint" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
                <path d="M10.5 5.5V4C10.5 3.17 9.83 2.5 9 2.5H4C3.17 2.5 2.5 3.17 2.5 4V9C2.5 9.83 3.17 10.5 4 10.5H5.5" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">예치액</p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
              <p className="text-3xl font-bold tracking-tight text-ink tabular-nums sm:text-4xl">
                {formatUsdc(campaign.raisedAmount)}
              </p>
              <span className="rounded-badge border border-accent/25 bg-accent-soft px-2 py-0.5 text-sm font-bold text-accent tabular-nums">
                {pct}%
              </span>
            </div>
            <p className="mt-1.5 text-sm text-mute tabular-nums">목표 {formatUsdc(campaign.goalAmount)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:min-w-[240px]">
            <div className="rounded-lg border border-line bg-raised/70 px-3.5 py-2.5">
              <p className="text-xs font-medium text-mute">바이어</p>
              <p className="mt-0.5 text-lg font-bold text-ink tabular-nums">
                {progress ? progress.contributorCount.toLocaleString('ko-KR') : '—'}명
              </p>
            </div>
            <div className="rounded-lg border border-line bg-raised/70 px-3.5 py-2.5">
              <p className="text-xs font-medium text-mute">마감까지</p>
              <p className="mt-0.5 text-lg font-bold text-ink tabular-nums">
                {progress ? formatRemaining(progress.remainingSeconds) : '—'}
              </p>
            </div>
          </div>
        </div>
        <div className="mt-5">
          <ProgressBar raised={campaign.raisedAmount} goal={campaign.goalAmount} tall />
        </div>
        {funding && (
          <Link to={`/campaign/${campaign.id}/contribute`} className={`${buttonPrimaryClass} mt-6 w-full py-3`}>
            Solana Pay로 선금 입금
          </Link>
        )}
      </Card>

      {tiers !== null && tiers.length > 0 && (
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-ink">주문 품목</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tiers.map((t) => {
              const soldOut = t.remaining !== null && t.remaining <= 0
              return (
                <div
                  key={t.tierId}
                  className="flex flex-col rounded-lg border border-line bg-raised/50 p-4"
                >
                  <p className="text-sm font-semibold text-ink">{t.title}</p>
                  <p className="mt-1 text-xl font-bold text-ink tabular-nums">{formatUsdc(t.price)}</p>
                  <ul className="mt-3 flex-1 space-y-1.5 border-t border-line pt-3 text-xs text-mute">
                    {t.items.map((item, i) => (
                      <li key={i} className="leading-relaxed">
                        · {item}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs font-medium text-faint tabular-nums">
                    {t.limit === null ? `${t.soldCount}건 발주` : soldOut ? '품절' : `${t.remaining}개 남음`}
                  </p>
                  {funding && (
                    <Link
                      to={`/campaign/${campaign.id}/contribute?tier=${t.tierId}`}
                      aria-disabled={soldOut}
                      className={`mt-3 rounded-control py-2 text-center text-sm font-semibold transition-colors ${
                        soldOut
                          ? 'pointer-events-none border border-line bg-raised text-faint'
                          : 'bg-primary text-white hover:bg-primary-deep'
                      }`}
                    >
                      이 품목으로 입금
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="border-b border-line pb-3.5">
            <h2 className="text-base font-semibold text-ink">에이전트 판단 로그</h2>
            <p className="mt-0.5 text-xs text-faint">모든 판단은 공개됩니다 — 누구나 감사할 수 있습니다</p>
          </div>
          <div className="mt-4">
            {decisions === null ? (
              <Spinner />
            ) : decisions.length === 0 ? (
              <EmptyNote message="아직 판단 기록이 없습니다." />
            ) : (
              <div className="divide-y divide-line">
                {decisions.map((d, i) => (
                  <div key={i} className="flex gap-3 py-3.5 first:pt-0 last:pb-0">
                    <AgentIcon role={d.agent} className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">{metaFor(d.agent).label}</span>
                          <ResultBadge result={d.result} />
                        </div>
                        <span className="text-xs text-faint tabular-nums">{formatDateTime(d.at)}</span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-mute">{d.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="border-b border-line pb-3.5">
              <h2 className="text-base font-semibold text-ink">정산 현황</h2>
              <p className="mt-0.5 text-xs text-faint">에스크로 잔액과 집행 내역은 온체인으로 검증됩니다</p>
            </div>
            {settlement === null ? (
              <Spinner />
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <StatTile label="집행" value={formatUsdc(settlement.releasedAmount)} />
                  <StatTile label="환불" value={formatUsdc(settlement.refundedAmount)} />
                  <StatTile
                    label="에스크로 잔액"
                    value={formatUsdc(settlement.remainingInEscrow)}
                    tone="accent"
                  />
                  <StatTile
                    label="AI 심사비"
                    value={formatUsdc(settlement.aiReviewCost)}
                    sub={settlement.aiReviewBudget !== null ? `/ ${formatUsdc(settlement.aiReviewBudget)}` : undefined}
                  />
                </div>
                {settlement.aiReceipts.length > 0 && (
                  <div className="space-y-2 border-t border-line pt-3.5">
                    <p className="text-xs font-semibold text-mute">AI 심사 영수증 (x402 micropay)</p>
                    <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                      {settlement.aiReceipts.slice(0, 4).map((r, i) => (
                        <div key={i} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                          <span className="font-mono text-mute">{r.resource}</span>
                          <span className="flex items-center gap-2">
                            {r.txSignature ? (
                              <TxLink signature={r.txSignature} />
                            ) : (
                              <span className="text-faint">정산 대기</span>
                            )}
                            <span className="font-semibold text-ink tabular-nums">{formatUsdc(r.amount)}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-ink">선적 서류</h2>
            <div className="mt-4 space-y-2.5">
              {quotes === null ? (
                <Spinner />
              ) : quotes.length === 0 ? (
                <EmptyNote message="제출된 선적 서류가 없습니다." />
              ) : (
                quotes.map((q) => (
                  <div
                    key={q.proofId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-raised/50 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink">{q.vendorName ?? '수출자'}</p>
                        <span className="rounded-badge border border-line bg-surface px-1.5 py-0.5 text-[11px] font-medium text-faint">
                          {q.type === 'quote' ? '선적 서류' : '영수증'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-ink tabular-nums">{formatUsdc(q.amount)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {q.fileUrl && (
                        <a
                          href={q.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-control border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium text-mute transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          파일
                        </a>
                      )}
                      <ProofBadge status={q.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-semibold text-ink">최근 입금</h2>
            <div className="mt-4">
              {contributions === null ? (
                <Spinner />
              ) : contributions.contributions.length === 0 ? (
                <EmptyNote message="아직 입금 내역이 없습니다." />
              ) : (
                <div className="divide-y divide-line">
                  {contributions.contributions.slice(0, 6).map((c, i) => (
                    <div key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                      <span className="font-medium text-ink">{c.name}</span>
                      <span className="flex items-center gap-2.5">
                        {c.txSignature ? (
                          <TxLink signature={c.txSignature} />
                        ) : (
                          <span className="font-mono text-xs text-faint">—</span>
                        )}
                        <span className="font-bold text-accent tabular-nums">+{formatUsdc(c.amount)}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {showBreakdown && (
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h2 className="text-base font-semibold text-ink">바이어별 정산 내역</h2>
            <p className="mt-0.5 text-xs text-faint">
              입금 비율 기반 환불 — 온체인 입금 기록으로 계산됩니다
            </p>
          </div>
          {breakdown === null ? (
            <Spinner />
          ) : breakdown.length === 0 ? (
            <div className="p-5 sm:p-6">
              <EmptyNote message="정산 내역이 없습니다." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-raised/70 text-left text-xs font-semibold text-mute">
                    <th className="px-5 py-2.5 sm:px-6">지갑</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">입금</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">환불</th>
                    <th className="px-5 py-2.5 text-right whitespace-nowrap sm:px-6">비율</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {breakdown.map((row, i) => (
                    <tr key={i} className="hover:bg-raised/40">
                      <td className="px-5 py-3 font-mono text-xs text-mute sm:px-6">{row.walletAddress}</td>
                      <td className="px-4 py-3 text-right font-medium text-ink tabular-nums whitespace-nowrap">
                        {formatUsdc(row.contributed)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-accent tabular-nums whitespace-nowrap">
                        {row.refunded > 0 ? formatUsdc(row.refunded) : '—'}
                      </td>
                      <td className="px-5 py-3 text-right text-mute tabular-nums whitespace-nowrap sm:px-6">
                        {(row.ratio * 100).toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
