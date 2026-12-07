import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import type {
  AgentDecision,
  AgentStatusItem,
  CampaignSummary,
  EvaluateResult,
  QuoteItem,
  Settlement,
  Tier,
} from '../api'
import { formatDateTime, formatUsdc, progressPercent, remainingUntil, toRawUnits } from '../lib/format'
import {
  AgentIcon,
  Card,
  EmptyNote,
  ErrorNote,
  NoticeBanner,
  ProgressBar,
  ProofBadge,
  ResultBadge,
  Spinner,
  StatTile,
  StatusBadge,
  TxLink,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
  metaFor,
} from '../components/ui'
import { useAuth } from '../store/auth'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [campaigns, setCampaigns] = useState<CampaignSummary[] | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [agents, setAgents] = useState<AgentStatusItem[] | null>(null)
  const [decisions, setDecisions] = useState<AgentDecision[] | null>(null)
  const [quotes, setQuotes] = useState<QuoteItem[] | null>(null)
  const [settlement, setSettlement] = useState<Settlement | null>(null)
  const [tiers, setTiers] = useState<Tier[] | null>(null)
  const [closing, setClosing] = useState(false)
  const [evaluatingId, setEvaluatingId] = useState<number | null>(null)
  const [evalResult, setEvalResult] = useState<{ proofId: number; result: EvaluateResult } | null>(null)
  const [auditing, setAuditing] = useState(false)
  const [auditNote, setAuditNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) navigate('/login', { state: { from: '/dashboard' } })
  }, [user, navigate])

  const loadCampaigns = useCallback(async () => {
    const list = await api.listCampaigns()
    setCampaigns(list)
    setSelectedId((prev) => prev ?? list[0]?.id ?? null)
  }, [])

  useEffect(() => {
    if (user) {
      loadCampaigns().catch((e: Error) => {
        setCampaigns([])
        setError(e.message)
      })
    }
  }, [user, loadCampaigns])

  const loadDetail = useCallback(async (campaignId: number) => {
    const [a, d, q, s, t] = await Promise.all([
      api.getAgentStatus(campaignId),
      api.getDecisions(campaignId),
      api.getQuotes(campaignId),
      api.getSettlement(campaignId),
      api.getTiers(campaignId),
    ])
    setAgents(a)
    setDecisions(d)
    setQuotes(q)
    setSettlement(s)
    setTiers(t)
  }, [])

  useEffect(() => {
    if (selectedId === null) return
    let alive = true
    setAgents(null)
    setDecisions(null)
    setQuotes(null)
    setSettlement(null)
    setTiers(null)
    setEvalResult(null)
    setAuditNote(null)
    void loadDetail(selectedId).catch((e: Error) => {
      if (alive) setError(e.message)
    })
    return () => {
      alive = false
    }
  }, [selectedId, loadDetail])

  const selected = campaigns?.find((c) => c.id === selectedId) ?? null

  async function handleClose() {
    if (!selected) return
    if (!window.confirm(`'${selected.title}' 주문을 조기 마감할까요?`)) return
    setClosing(true)
    setError(null)
    try {
      await api.closeCampaign(selected.id)
      await loadCampaigns()
      await loadDetail(selected.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : '마감에 실패했습니다.')
    } finally {
      setClosing(false)
    }
  }

  async function handleEvaluate(proofId: number) {
    if (!selected) return
    setEvaluatingId(proofId)
    setEvalResult(null)
    setError(null)
    try {
      const result = await api.evaluatePolicy(selected.id, proofId)
      setEvalResult({ proofId, result })
      await loadDetail(selected.id)
      await loadCampaigns()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI 심사에 실패했습니다.')
    } finally {
      setEvaluatingId(null)
    }
  }

  async function handleAudit() {
    if (!selected) return
    setAuditing(true)
    setAuditNote(null)
    setError(null)
    try {
      const result = await api.runAudit(selected.id)
      setAuditNote(
        result.passed
          ? `감사 통과 — 영수증 ${result.checkedCount}건 전수 대조 완료, 불일치 없음`
          : `불일치 ${result.flagged.length}건 발견 — 해당 수출자 allowlist 자동 차단: ${result.flagged
              .map((f) => `서류 #${f.proofId} (${f.reason})`)
              .join(', ')}`,
      )
      await loadDetail(selected.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : '감사 실행에 실패했습니다.')
    } finally {
      setAuditing(false)
    }
  }

  if (!user) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">개설자 대시보드</h1>
          <p className="mt-1 text-sm text-mute">
            집행 버튼은 없습니다 — 에이전트가 정책대로 집행하고, 주문 개설자는 상태만 봅니다
          </p>
        </div>
        <Link to="/campaign/new" className={buttonPrimaryClass}>
          + 새 주문
        </Link>
      </div>

      {error && <ErrorNote message={error} />}

      {campaigns === null ? (
        <Spinner label="불러오는 중" />
      ) : campaigns.length === 0 ? (
        <EmptyNote message="아직 주문이 없습니다. 첫 주문을 열어보세요." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[296px_1fr]">
          <div className="space-y-2">
            {campaigns.map((c) => {
              const active = selectedId === c.id
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  aria-current={active ? 'true' : undefined}
                  className={`w-full rounded-card border px-4 py-3.5 text-left transition-all ${
                    active
                      ? 'border-primary bg-primary-soft/45 shadow-card ring-1 ring-primary/15'
                      : 'border-line bg-surface hover:border-line-strong hover:bg-raised/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className={`truncate text-sm font-semibold ${active ? 'text-primary-deep' : 'text-ink'}`}>
                      {c.title}
                    </p>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="mt-2.5">
                    <ProgressBar raised={c.raisedAmount} goal={c.goalAmount} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-mute tabular-nums">
                    <span className="font-semibold text-ink">{progressPercent(c.raisedAmount, c.goalAmount)}%</span>
                    <span>{remainingUntil(c.deadline)}</span>
                  </div>
                </button>
              )
            })}
          </div>

          {selected && (
            <div className="min-w-0 space-y-6">
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold tracking-tight text-ink">{selected.title}</h2>
                      <StatusBadge status={selected.status} />
                    </div>
                    <p className="mt-1.5 text-sm text-mute tabular-nums">
                      <span className="font-semibold text-ink">{formatUsdc(selected.raisedAmount)}</span> /{' '}
                      {formatUsdc(selected.goalAmount)} · {remainingUntil(selected.deadline)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/campaign/${selected.id}`} className={`${buttonSecondaryClass} py-1.5 text-xs sm:text-sm`}>
                      공개 페이지
                    </Link>
                    {selected.status === '모금중' && (
                      <button
                        onClick={handleClose}
                        disabled={closing}
                        className="rounded-control border border-warn/40 bg-warn-soft px-3 py-1.5 text-xs font-semibold text-warn transition-colors hover:border-warn hover:bg-warn/15 disabled:opacity-50 sm:text-sm"
                      >
                        {closing ? '마감 중…' : '조기 마감'}
                      </button>
                    )}
                  </div>
                </div>
                {settlement && (
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                )}
              </Card>

              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">서류 심사</h3>
                  <button
                    onClick={handleAudit}
                    disabled={auditing}
                    className={`${buttonSecondaryClass} gap-1.5 px-3 py-1.5 text-xs`}
                  >
                    <svg className="h-3.5 w-3.5 text-mute" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M8 2L13 4.2V7.9C13 10.9 10.9 13.2 8 14.1C5.1 13.2 3 10.9 3 7.9V4.2L8 2Z"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                      <path d="M5.8 8.1L7.3 9.6L10.3 6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {auditing ? '감사 중…' : '영수증 사후 감사 실행'}
                  </button>
                </div>
                {auditNote && (
                  <div className="mb-3">
                    <NoticeBanner message={auditNote} />
                  </div>
                )}
                <Card className="divide-y divide-line">
                  {quotes === null ? (
                    <Spinner />
                  ) : quotes.length === 0 ? (
                    <div className="p-5">
                      <EmptyNote message="제출된 서류가 없습니다. 수출자 콘솔에서 선적 서류를 제출할 수 있습니다." />
                    </div>
                  ) : (
                    quotes.map((q) => (
                      <div key={q.proofId} className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-faint tabular-nums">
                                #{q.proofId}
                              </span>
                              <p className="text-sm font-semibold text-ink">{q.vendorName ?? '수출자'}</p>
                              <span className="rounded-badge border border-line bg-raised px-1.5 py-0.5 text-[11px] font-medium text-mute">
                                {q.type === 'quote' ? '선적 서류' : '영수증'}
                              </span>
                            </div>
                            <p className="mt-1 text-base font-bold text-ink tabular-nums">{formatUsdc(q.amount)}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {q.fileUrl && (
                              <a
                                href={q.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-control border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-mute transition-colors hover:border-primary/40 hover:text-primary"
                              >
                                파일
                              </a>
                            )}
                            <ProofBadge status={q.status} />
                            {q.type === 'quote' && q.status === '검토중' && (
                              <button
                                onClick={() => handleEvaluate(q.proofId)}
                                disabled={evaluatingId !== null}
                                className="rounded-control bg-primary px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary-deep disabled:opacity-50"
                              >
                                {evaluatingId === q.proofId ? 'Gemini 심사 중…' : 'AI 심사 실행'}
                              </button>
                            )}
                          </div>
                        </div>
                        {evalResult?.proofId === q.proofId && (
                          <div
                            className={`mt-4 rounded-lg border border-l-4 px-4 py-3.5 text-sm ${
                              evalResult.result.decision === 'approve'
                                ? 'border-accent/25 border-l-accent bg-accent-soft/60'
                                : 'border-danger/25 border-l-danger bg-danger-soft/70'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p
                                className={`text-sm font-bold ${
                                  evalResult.result.decision === 'approve' ? 'text-accent' : 'text-danger'
                                }`}
                              >
                                {evalResult.result.decision === 'approve' ? '✓ 승인' : '✕ 거절'}
                              </p>
                              <span className="font-mono text-xs text-mute">
                                {evalResult.result.model}
                                {evalResult.result.readFile ? ' · 서류 파일 판독' : ''}
                              </span>
                            </div>
                            <ul className="mt-2 space-y-1 text-xs leading-relaxed text-ink">
                              {evalResult.result.reasons.map((r, i) => (
                                <li key={i}>· {r}</li>
                              ))}
                            </ul>
                            {(evalResult.result.micropay.paid || evalResult.result.execution) && (
                              <div className="mt-3 space-y-1.5 border-t border-line pt-2.5">
                                {evalResult.result.micropay.paid && evalResult.result.micropay.txSignature && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <span className="font-medium text-mute tabular-nums">
                                      심사비 micropay {formatUsdc(evalResult.result.micropay.amount ?? 0)}
                                    </span>
                                    <TxLink signature={evalResult.result.micropay.txSignature} />
                                  </div>
                                )}
                                {evalResult.result.execution?.executed && evalResult.result.execution.txSignature && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-primary tabular-nums">
                                      집행 {formatUsdc(evalResult.result.execution.releasedAmount ?? 0)}
                                    </span>
                                    <TxLink signature={evalResult.result.execution.txSignature} tone="primary" />
                                  </div>
                                )}
                                {evalResult.result.execution && !evalResult.result.execution.executed && (
                                  <p className="text-xs font-medium text-warn">{evalResult.result.execution.reason}</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </Card>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-ink">에이전트 크루</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {agents === null ? (
                    <div className="sm:col-span-2">
                      <Spinner />
                    </div>
                  ) : (
                    agents.map((a) => (
                      <Card key={a.role} className="p-4">
                        <div className="flex items-center gap-3">
                          <AgentIcon role={a.role} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-ink">{metaFor(a.role).label}</p>
                            <p className="truncate text-xs text-faint">{metaFor(a.role).duty}</p>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                              a.state === 'running'
                                ? 'border-accent/25 bg-accent-soft text-accent'
                                : a.state === 'waiting'
                                  ? 'border-warn/25 bg-warn-soft text-warn'
                                  : 'border-line bg-raised text-faint'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                a.state === 'running'
                                  ? 'animate-pulse bg-accent'
                                  : a.state === 'waiting'
                                    ? 'bg-warn'
                                    : 'bg-faint'
                              }`}
                            />
                            {a.state}
                          </span>
                        </div>
                        {a.lastDecision && (
                          <p className="mt-2.5 truncate border-t border-line pt-2 text-xs text-mute">
                            최근:{' '}
                            <span
                              className={`font-mono font-semibold ${
                                a.lastDecision.decision === 'approve' ? 'text-accent' : 'text-danger'
                              }`}
                            >
                              {a.lastDecision.decision}
                            </span>{' '}
                            {a.lastDecision.reason ?? ''}
                          </p>
                        )}
                      </Card>
                    ))
                  )}
                </div>
              </div>

              {selected.status === '모금중' && (
                <TierManager campaignId={selected.id} tiers={tiers} onCreated={() => loadDetail(selected.id)} />
              )}

              <div>
                <h3 className="mb-3 text-sm font-semibold text-ink">판단 · 집행 로그</h3>
                <Card className="divide-y divide-line">
                  {decisions === null ? (
                    <Spinner />
                  ) : decisions.length === 0 ? (
                    <div className="p-5">
                      <EmptyNote message="아직 판단 기록이 없습니다." />
                    </div>
                  ) : (
                    decisions.map((d, i) => (
                      <div key={i} className="flex items-start gap-3 px-5 py-4">
                        <AgentIcon role={d.agent} className="mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-ink">{metaFor(d.agent).label}</span>
                              <span className="rounded-badge bg-raised px-1.5 py-0.5 font-mono text-[11px] text-faint">
                                {d.action}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <ResultBadge result={d.result} />
                              <span className="text-xs text-faint tabular-nums">{formatDateTime(d.at)}</span>
                            </div>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-mute">{d.reason}</p>
                        </div>
                      </div>
                    ))
                  )}
                </Card>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function TierManager({
  campaignId,
  tiers,
  onCreated,
}: {
  campaignId: number
  tiers: Tier[] | null
  onCreated: () => void
}) {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [items, setItems] = useState('')
  const [limit, setLimit] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const priceUsdc = Number(price)
    const itemList = items
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!title.trim() || !Number.isFinite(priceUsdc) || priceUsdc <= 0 || itemList.length === 0) {
      setError('품목명·가격·구성품을 확인해주세요. 구성품은 쉼표로 구분합니다.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const limitNum = Number(limit)
      await api.createTier(campaignId, {
        title: title.trim(),
        price: toRawUnits(priceUsdc),
        items: itemList,
        limit: Number.isInteger(limitNum) && limitNum > 0 ? limitNum : null,
      })
      setTitle('')
      setPrice('')
      setItems('')
      setLimit('')
      setShowForm(false)
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : '품목 추가에 실패했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">주문 품목</h3>
        <button
          onClick={() => setShowForm((v) => !v)}
          className={`${buttonSecondaryClass} px-3 py-1.5 text-xs`}
        >
          {showForm ? '닫기' : '+ 품목 추가'}
        </button>
      </div>
      {error && (
        <div className="mb-3">
          <ErrorNote message={error} />
        </div>
      )}
      {showForm && (
        <Card className="mb-3 p-5">
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="품목명 (예: 선크림 50ml 5카톤)"
              className={inputClass}
            />
            <input
              type="number"
              min="0"
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="가격 (USDC)"
              className={`${inputClass} tabular-nums`}
            />
            <input
              value={items}
              onChange={(e) => setItems(e.target.value)}
              placeholder="구성품 (쉼표 구분: 선크림 50ml 240개, 영문 라벨)"
              className={`${inputClass} sm:col-span-2`}
            />
            <input
              type="number"
              min="1"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="수량 제한 (선택)"
              className={`${inputClass} tabular-nums`}
            />
            <button type="submit" disabled={submitting} className={buttonPrimaryClass}>
              {submitting ? '추가 중…' : '추가'}
            </button>
          </form>
        </Card>
      )}
      {tiers !== null && tiers.length > 0 && (
        <Card className="divide-y divide-line">
          {tiers.map((t) => (
            <div key={t.tierId} className="flex items-center justify-between gap-3 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{t.title}</p>
                <p className="mt-0.5 truncate text-xs text-faint">{t.items.join(' · ')}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-bold text-ink tabular-nums">{formatUsdc(t.price)}</p>
                <p className="mt-0.5 text-xs text-faint tabular-nums">
                  {t.limit === null ? `${t.soldCount}건 발주` : `${t.soldCount}/${t.limit} 발주`}
                </p>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
