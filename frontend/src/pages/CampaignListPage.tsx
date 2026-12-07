import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import type { CampaignStatus, CampaignSummary } from '../api'
import { formatUsdc, progressPercent, remainingUntil } from '../lib/format'
import { Card, EmptyNote, ProgressBar, Spinner, StatusBadge, statusLabel } from '../components/ui'

const filters: Array<CampaignStatus | '전체'> = ['전체', '모금중', '집행중', '환불중', '종료']

export default function CampaignListPage() {
  const [campaigns, setCampaigns] = useState<CampaignSummary[] | null>(null)
  const [filter, setFilter] = useState<CampaignStatus | '전체'>('전체')

  useEffect(() => {
    let alive = true
    setCampaigns(null)
    api
      .listCampaigns(filter === '전체' ? undefined : { status: filter })
      .then((list) => {
        if (alive) setCampaigns(list)
      })
      .catch(() => {
        if (alive) setCampaigns([])
      })
    return () => {
      alive = false
    }
  }, [filter])

  return (
    <div className="space-y-7">
      <section className="space-y-3 border-b border-line pb-7 pt-2">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
          <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M8 2L13 4.2V7.9C13 10.9 10.9 13.2 8 14.1C5.1 13.2 3 10.9 3 7.9V4.2L8 2Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M5.8 8.1L7.3 9.6L10.3 6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          신뢰하는 사람 → 검증하는 프로토콜
        </p>
        <h1 className="max-w-2xl text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">
          수출 대행의 집행 버튼을 없앤
          <br />
          선적 증빙 에스크로
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-mute sm:text-[15px]">
          바이어의 선금을 Solana 에스크로에 보관하고, 선적 서류가 주문 조건과 맞을 때만 수출자에게 지급합니다.
          주문 개설자(수출 대행)는 자금에 손댈 수 없습니다 — 온체인이 증명합니다.
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="주문 상태 필터">
        {filters.map((f) => {
          const active = filter === f
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={active}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? 'border-ink bg-ink text-white'
                  : 'border-line bg-surface text-mute hover:border-line-strong hover:text-ink'
              }`}
            >
              {f === '전체' ? f : statusLabel(f)}
            </button>
          )
        })}
      </div>

      {campaigns === null ? (
        <Spinner label="주문 불러오는 중" />
      ) : campaigns.length === 0 ? (
        <EmptyNote message="해당 상태의 주문이 없습니다." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {campaigns.map((c) => {
            const pct = progressPercent(c.raisedAmount, c.goalAmount)
            return (
              <Link key={c.id} to={`/campaign/${c.id}`} className="group block">
                <Card className="flex h-full flex-col justify-between p-5 transition-all group-hover:border-primary/40 group-hover:shadow-card-hover">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center rounded-badge border border-line bg-raised px-2 py-0.5 text-xs font-medium text-mute">
                        {c.category}
                      </span>
                      <StatusBadge status={c.status} />
                    </div>
                    <h2 className="text-base font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
                      {c.title}
                    </h2>
                  </div>

                  <div className="mt-5 space-y-2.5 border-t border-line pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-lg font-bold tracking-tight text-ink tabular-nums">
                        {formatUsdc(c.raisedAmount)}
                      </span>
                      <span className="rounded-badge bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    <ProgressBar raised={c.raisedAmount} goal={c.goalAmount} />
                    <div className="flex items-center justify-between gap-2 text-xs text-mute tabular-nums">
                      <span>목표 {formatUsdc(c.goalAmount)}</span>
                      <span className="font-medium text-faint">{remainingUntil(c.deadline)}</span>
                    </div>
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
