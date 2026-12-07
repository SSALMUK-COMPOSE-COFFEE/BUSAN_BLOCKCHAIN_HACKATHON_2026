import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import type { CampaignPolicy, CategoryPolicy } from '../api'
import { toRawUnits } from '../lib/format'
import { Card, ErrorNote, buttonPrimaryClass, inputClass } from '../components/ui'
import { useAuth } from '../store/auth'

const categories = ['화장품', '식품', '의료용품', '생활용품', '기타']

export default function CampaignCreatePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(categories[0])
  const [goal, setGoal] = useState('')
  const [deadline, setDeadline] = useState('')
  const [maxUnitPrice, setMaxUnitPrice] = useState('')
  const [maxTotal, setMaxTotal] = useState('')
  const [unitLabel, setUnitLabel] = useState('')
  const [aiReviewBudget, setAiReviewBudget] = useState('')
  const [allowSurplusScaling, setAllowSurplusScaling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!user) navigate('/login', { state: { from: '/campaign/new' } })
  }, [user, navigate])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const goalUsdc = Number(goal)
    if (!title.trim() || !Number.isFinite(goalUsdc) || goalUsdc <= 0 || !deadline) {
      setError('제목·목표 금액·마감일을 확인해주세요.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const categoryPolicy: CategoryPolicy = {}
      const unit = Number(maxUnitPrice)
      const total = Number(maxTotal)
      if (Number.isFinite(unit) && unit > 0) categoryPolicy.maxUnitPrice = toRawUnits(unit)
      if (Number.isFinite(total) && total > 0) categoryPolicy.maxTotal = toRawUnits(total)
      if (unitLabel.trim()) categoryPolicy.unitLabel = unitLabel.trim()
      const policy: CampaignPolicy = {}
      if (Object.keys(categoryPolicy).length > 0) policy.categories = { [category]: categoryPolicy }
      const budget = Number(aiReviewBudget)
      if (Number.isFinite(budget) && budget > 0) policy.aiReviewBudget = toRawUnits(budget)
      if (allowSurplusScaling) policy.allowSurplusScaling = true
      const result = await api.createCampaign({
        title: title.trim(),
        category,
        goalAmount: toRawUnits(goalUsdc),
        deadline: new Date(deadline).toISOString(),
        policy,
      })
      navigate(`/campaign/${result.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : '주문 개설에 실패했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!user) return null

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1.5">
        <Link to="/dashboard" className="inline-flex items-center text-sm font-medium text-mute transition-colors hover:text-ink">
          ← 대시보드
        </Link>
        <h1 className="pt-1 text-2xl font-bold tracking-tight text-ink">새 주문</h1>
        <p className="text-sm text-mute">
          생성과 동시에 온체인 escrow가 만들어지고, 에이전트 크루가 정책을 넘겨받습니다
        </p>
      </div>

      {error && <ErrorNote message={error} />}

      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block">
            <span className="text-sm font-medium text-ink">주문명</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="선크림 50ml 2,000개 (호치민행)"
              className={`${inputClass} mt-1.5`}
            />
          </label>

          <div>
            <span className="text-sm font-medium text-ink">카테고리</span>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="카테고리 선택">
              {categories.map((c) => {
                const active = category === c
                return (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setCategory(c)}
                    aria-pressed={active}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? 'border-ink bg-ink text-white'
                        : 'border-line-strong bg-surface text-mute hover:bg-raised hover:text-ink'
                    }`}
                  >
                    {c}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-ink">목표 금액 (USDC)</span>
              <input
                type="number"
                min="1"
                step="any"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="30000"
                className={`${inputClass} mt-1.5 tabular-nums`}
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-ink">마감일</span>
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={`${inputClass} mt-1.5 tabular-nums [color-scheme:light]`}
              />
            </label>
          </div>

          <fieldset className="rounded-lg border border-line bg-raised/60 p-4 sm:p-5">
            <legend className="px-1 text-sm font-semibold text-ink">집행 정책 (선택)</legend>
            <p className="text-xs leading-relaxed text-mute">
              에이전트가 이 한도를 넘는 지출을 자동 거절합니다 — {category} 카테고리에 적용
            </p>
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-mute">단가 한도 (USDC)</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={maxUnitPrice}
                  onChange={(e) => setMaxUnitPrice(e.target.value)}
                  placeholder="12000"
                  className={`${inputClass} mt-1 py-2 tabular-nums`}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-mute">총액 한도 (USDC)</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={maxTotal}
                  onChange={(e) => setMaxTotal(e.target.value)}
                  placeholder="28000"
                  className={`${inputClass} mt-1 py-2 tabular-nums`}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-mute">단가 단위 표기</span>
                <input
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  maxLength={30}
                  placeholder="1개"
                  className={`${inputClass} mt-1 py-2`}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-mute">AI 심사 예산 (USDC)</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={aiReviewBudget}
                  onChange={(e) => setAiReviewBudget(e.target.value)}
                  placeholder="20"
                  className={`${inputClass} mt-1 py-2 tabular-nums`}
                />
              </label>
            </div>
            <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={allowSurplusScaling}
                onChange={(e) => setAllowSurplusScaling(e.target.checked)}
                className="h-4 w-4 rounded border-line-strong accent-primary"
              />
              <span>초과 예치 시 한도를 예치 비율만큼 확대 허용</span>
            </label>
          </fieldset>

          <button type="submit" disabled={submitting} className={`${buttonPrimaryClass} w-full py-3`}>
            {submitting ? 'escrow 생성 중…' : '주문 개설하기'}
          </button>
        </form>
      </Card>
    </div>
  )
}
