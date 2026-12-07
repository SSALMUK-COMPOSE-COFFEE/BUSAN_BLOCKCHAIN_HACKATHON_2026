import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import type { CampaignSummary, Vendor } from '../api'
import { formatUsdc, toRawUnits } from '../lib/format'
import {
  Card,
  ErrorNote,
  NoticeBanner,
  Spinner,
  buttonPrimaryClass,
  inputClass,
  statusLabel,
} from '../components/ui'

const KEY_STORAGE = 'chongdae.vendor.key'
const ID_STORAGE = 'chongdae.vendor.id'

const ACCEPTED = '.pdf,.png,.jpg,.jpeg,.webp'
const MAX_BYTES = 12 * 1024 * 1024

interface ItemRow {
  name: string
  unitPrice: string
  quantity: string
}

const emptyRow: ItemRow = { name: '', unitPrice: '', quantity: '1' }

export default function VendorConsolePage() {
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(KEY_STORAGE) ?? '')
  const [vendorId, setVendorId] = useState(() => localStorage.getItem(ID_STORAGE) ?? '')
  const [vendors, setVendors] = useState<Vendor[] | null>(null)
  const [campaigns, setCampaigns] = useState<CampaignSummary[] | null>(null)
  const [proofType, setProofType] = useState<'quote' | 'receipt'>('quote')
  const [campaignId, setCampaignId] = useState('')
  const [rows, setRows] = useState<ItemRow[]>([{ ...emptyRow }])
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ proofId: number; type: 'quote' | 'receipt' } | null>(null)

  useEffect(() => {
    let alive = true
    api
      .listVendors()
      .then((list) => {
        if (alive) setVendors(list)
      })
      .catch((e: Error) => {
        if (alive) {
          setVendors([])
          setError(e.message)
        }
      })
    api
      .listCampaigns()
      .then((list) => {
        if (alive) {
          setCampaigns(list)
          setCampaignId((prev) => prev || String(list[0]?.id ?? ''))
        }
      })
      .catch((e: Error) => {
        if (alive) {
          setCampaigns([])
          setError(e.message)
        }
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(KEY_STORAGE, apiKey)
  }, [apiKey])

  useEffect(() => {
    localStorage.setItem(ID_STORAGE, vendorId)
  }, [vendorId])

  const totalRaw = useMemo(
    () =>
      rows.reduce((sum, row) => {
        const price = Number(row.unitPrice)
        const qty = Number(row.quantity)
        if (!Number.isFinite(price) || !Number.isFinite(qty)) return sum
        return sum + toRawUnits(price) * qty
      }, 0),
    [rows],
  )

  function updateRow(index: number, patch: Partial<ItemRow>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  function handleFile(selected: File | null) {
    if (selected && selected.size > MAX_BYTES) {
      setError('파일이 너무 큽니다. 12MB 이하로 올려주세요.')
      setFile(null)
      return
    }
    setError(null)
    setFile(selected)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setResult(null)
    if (!apiKey.trim() || !vendorId) {
      setError('수출자 API 키와 수출자를 선택해주세요.')
      return
    }
    if (!campaignId) {
      setError('주문을 선택해주세요.')
      return
    }
    const items = rows
      .filter((r) => r.name.trim())
      .map((r) => ({
        name: r.name.trim(),
        unitPrice: toRawUnits(Number(r.unitPrice)),
        quantity: Number(r.quantity),
      }))
    if (items.length === 0 || items.some((i) => !Number.isFinite(i.unitPrice) || i.unitPrice <= 0 || !Number.isInteger(i.quantity) || i.quantity <= 0)) {
      setError('항목명·단가·수량을 확인해주세요.')
      return
    }
    if (!file) {
      setError(proofType === 'quote' ? '선적 서류 파일을 첨부해주세요.' : '영수증 파일을 첨부해주세요.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const fileUrl = await api.uploadProofFile(apiKey.trim(), file)
      const input = {
        campaignId: Number(campaignId),
        items,
        totalAmount: items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
        fileUrl,
      }
      const proofId =
        proofType === 'quote'
          ? await api.submitQuote(apiKey.trim(), Number(vendorId), input)
          : await api.submitReceipt(apiKey.trim(), input)
      setResult({ proofId, type: proofType })
      setRows([{ ...emptyRow }])
      setFile(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : '제출에 실패했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  if (vendors === null || campaigns === null) return <Spinner label="불러오는 중" />

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1.5">
        <Link to="/vendors" className="inline-flex items-center text-sm font-medium text-mute transition-colors hover:text-ink">
          ← 수출자 목록
        </Link>
        <h1 className="pt-1 text-2xl font-bold tracking-tight text-ink">수출자 콘솔</h1>
        <p className="text-sm text-mute">
          선적 서류(상업송장·운송장)나 영수증을 제출하면 AI 에이전트가 주문 정책과 대조해 심사합니다
        </p>
      </div>

      {error && <ErrorNote message={error} />}

      {result && (
        <div className="space-y-1">
          <NoticeBanner
            message={`${result.type === 'quote' ? '선적 서류' : '영수증'} 제출 완료 — 서류 #${result.proofId} (검토중)`}
          />
          <p className="px-1 text-xs text-mute">
            심사 결과는 주문 상세의 판단 로그에서 확인할 수 있습니다.
          </p>
        </div>
      )}

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-ink">인증</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-ink">수출자 API 키</span>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="등록 시 발급된 키"
              className={`${inputClass} mt-1.5 font-mono`}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">수출자</span>
            <select
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              className={`${inputClass} mt-1.5`}
            >
              <option value="">선택</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                  {v.allowlisted ? '' : ' (allowlist 대기)'}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="inline-flex rounded-control border border-line bg-raised p-1">
            {(['quote', 'receipt'] as const).map((t) => {
              const active = proofType === t
              return (
                <button
                  type="button"
                  key={t}
                  onClick={() => setProofType(t)}
                  aria-pressed={active}
                  className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                    active ? 'bg-surface text-ink shadow-card font-semibold' : 'text-mute hover:text-ink'
                  }`}
                >
                  {t === 'quote' ? '선적 서류' : '영수증'}
                </button>
              )
            })}
          </div>

          <label className="block">
            <span className="text-sm font-medium text-ink">주문</span>
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className={`${inputClass} mt-1.5`}
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} {c.title} ({statusLabel(c.status)})
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="text-sm font-medium text-ink">항목</span>
            <div className="mt-2 space-y-2.5">
              {rows.map((row, i) => (
                <div key={i} className="grid grid-cols-[1fr_5rem_auto] gap-2 sm:flex sm:items-center">
                  <input
                    value={row.name}
                    onChange={(e) => updateRow(i, { name: e.target.value })}
                    placeholder="항목명"
                    className={`${inputClass} col-span-3 py-2 sm:col-span-1 sm:min-w-0 sm:flex-1`}
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={row.unitPrice}
                    onChange={(e) => updateRow(i, { unitPrice: e.target.value })}
                    placeholder="단가(USDC)"
                    className={`${inputClass} py-2 tabular-nums sm:w-32`}
                  />
                  <input
                    type="number"
                    min="1"
                    value={row.quantity}
                    onChange={(e) => updateRow(i, { quantity: e.target.value })}
                    placeholder="수량"
                    className={`${inputClass} py-2 tabular-nums sm:w-20`}
                  />
                  <button
                    type="button"
                    onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : prev))}
                    className="rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-faint transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, { ...emptyRow }])}
                className="text-sm font-semibold text-primary underline-offset-2 hover:underline"
              >
                + 항목 추가
              </button>
              <span className="text-sm text-mute tabular-nums">
                총액 <span className="ml-1 text-base font-bold text-ink">{formatUsdc(totalRaw)}</span>
              </span>
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-ink">
              {proofType === 'quote' ? '선적 서류 파일' : '영수증 파일'} (PDF·PNG·JPG·WebP, 12MB 이하)
            </span>
            <input
              type="file"
              accept={ACCEPTED}
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
              className="mt-1.5 w-full rounded-control border border-dashed border-line-strong bg-raised/60 px-3.5 py-2.5 text-sm text-mute file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-line-strong file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink hover:border-primary/50"
            />
            <span className="mt-1.5 block text-xs text-faint">
              Gemini가 파일을 직접 읽고 신고 금액과 대조합니다 — 구조화 데이터만으로는 심사되지 않습니다
            </span>
          </label>

          <button type="submit" disabled={submitting} className={`${buttonPrimaryClass} w-full py-3`}>
            {submitting ? '업로드 · 제출 중…' : proofType === 'quote' ? '선적 서류 제출' : '영수증 제출'}
          </button>
        </form>
      </Card>
    </div>
  )
}
