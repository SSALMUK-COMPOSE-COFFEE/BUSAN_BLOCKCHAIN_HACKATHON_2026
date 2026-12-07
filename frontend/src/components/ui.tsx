import type { ReactNode } from 'react'
import type { AgentDecision, AgentRole, CampaignStatus, ProofStatus } from '../api'
import { explorerTxUrl, progressPercent, shortAddress } from '../lib/format'

const statusStyles: Record<CampaignStatus, { badge: string; dot: string }> = {
  모금중: {
    badge: 'border-primary/20 bg-primary-soft text-primary',
    dot: 'bg-primary',
  },
  집행중: {
    badge: 'border-accent/20 bg-accent-soft text-accent',
    dot: 'bg-accent',
  },
  환불중: {
    badge: 'border-warn/25 bg-warn-soft text-warn',
    dot: 'bg-warn',
  },
  종료: {
    badge: 'border-line-strong bg-raised text-mute',
    dot: 'bg-faint',
  },
}

const statusLabels: Record<CampaignStatus, string> = {
  모금중: '예치중',
  집행중: '집행중',
  환불중: '환불중',
  종료: '종료',
}

export function statusLabel(status: CampaignStatus): string {
  return statusLabels[status] ?? status
}

export function StatusBadge({ status }: { status: CampaignStatus }) {
  const tone = statusStyles[status]
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 ${tone.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
      {statusLabel(status)}
    </span>
  )
}

const proofStyles: Record<ProofStatus, string> = {
  검토중: 'border-warn/25 bg-warn-soft text-warn',
  승인: 'border-accent/25 bg-accent-soft text-accent',
  거절: 'border-danger/25 bg-danger-soft text-danger',
}

export function ProofBadge({ status }: { status: ProofStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 ${proofStyles[status]}`}
    >
      {status === '승인' && (
        <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {status === '거절' && (
        <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}
      {status === '검토중' && (
        <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 5.2V8.2L10 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {status}
    </span>
  )
}

const decisionResultStyles: Record<AgentDecision['result'], string> = {
  approve: 'border-accent/25 bg-accent-soft text-accent',
  reject: 'border-danger/25 bg-danger-soft text-danger',
  execute: 'border-primary/25 bg-primary-soft text-primary',
  info: 'border-line-strong bg-raised text-mute',
}

export function ResultBadge({ result }: { result: AgentDecision['result'] }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-badge border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide ${decisionResultStyles[result]}`}
    >
      {result}
    </span>
  )
}

export function ProgressBar({ raised, goal, tall = false }: { raised: number; goal: number; tall?: boolean }) {
  const pct = progressPercent(raised, goal)
  const complete = pct >= 100
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`w-full overflow-hidden rounded-full bg-line/80 ${tall ? 'h-2.5' : 'h-1.5'}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ${complete ? 'bg-accent' : 'bg-primary'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

export const agentMeta: Record<AgentRole, { label: string; icon: string; duty: string }> = {
  orchestrator: { label: '오케스트레이터', icon: 'OR', duty: '정책 보유 · 전체 조율' },
  'vendor-negotiation': { label: '수출자 협의', icon: 'VN', duty: 'A2A 조건 협의' },
  'verify-audit': { label: '검증 · 감사', icon: 'VA', duty: '선적 서류 ↔ 지급 대조' },
  'settlement-refund': { label: '정산 · 환불', icon: 'SR', duty: 'release / refund 트리거' },
}

const FALLBACK_AGENT_META = { label: '알 수 없는 에이전트', icon: 'AG', duty: '' }

export function metaFor(role: string) {
  return agentMeta[role as AgentRole] ?? FALLBACK_AGENT_META
}

export function AgentIcon({ role, className = '' }: { role: string; className?: string }) {
  const base = `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-mute ${className}`
  switch (role) {
    case 'orchestrator':
      return (
        <span className={base} aria-hidden="true">
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none">
            <path d="M10 3.5L16.5 7L10 10.5L3.5 7L10 3.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M3.5 10.2L10 13.7L16.5 10.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M3.5 13.4L10 16.9L16.5 13.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )
    case 'vendor-negotiation':
      return (
        <span className={base} aria-hidden="true">
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none">
            <rect x="3.5" y="4.5" width="13" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <path d="M6.5 8.5H13.5M6.5 11.5H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </span>
      )
    case 'verify-audit':
      return (
        <span className={base} aria-hidden="true">
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none">
            <path d="M10 2.75L15.75 5.25V9.75C15.75 13.4 13.3 16.15 10 17.25C6.7 16.15 4.25 13.4 4.25 9.75V5.25L10 2.75Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M7.5 10L9.2 11.7L12.7 8.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )
    case 'settlement-refund':
      return (
        <span className={base} aria-hidden="true">
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none">
            <path d="M4.5 7.5H15.5M15.5 7.5L12.75 4.75M15.5 7.5L12.75 10.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M15.5 12.5H4.5M4.5 12.5L7.25 9.75M4.5 12.5L7.25 15.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )
    default:
      return (
        <span className={base} aria-hidden="true">
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="6" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="10" cy="10" r="1.5" fill="currentColor" />
          </svg>
        </span>
      )
  }
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-card border border-line bg-card shadow-card ${className}`}>
      {children}
    </div>
  )
}

export function StatTile({
  label,
  value,
  sub,
  tone = 'default',
}: {
  label: string
  value: string
  sub?: string
  tone?: 'default' | 'accent'
}) {
  return (
    <div className="rounded-lg border border-line bg-raised/70 px-3.5 py-3">
      <p className="text-xs font-medium text-mute">{label}</p>
      <p className={`mt-1 text-sm font-bold tabular-nums ${tone === 'accent' ? 'text-accent' : 'text-ink'}`}>
        {value}
        {sub && <span className="ml-1 text-xs font-normal text-faint">{sub}</span>}
      </p>
    </div>
  )
}

export function TxLink({
  signature,
  full = false,
  tone = 'neutral',
}: {
  signature: string
  full?: boolean
  tone?: 'neutral' | 'primary'
}) {
  const toneClass =
    tone === 'primary'
      ? 'border-primary/25 bg-primary-soft text-primary hover:border-primary/50 hover:bg-primary/10'
      : 'border-line bg-raised text-mute hover:border-primary/35 hover:bg-primary-soft/60 hover:text-primary'
  return (
    <a
      href={explorerTxUrl(signature)}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 rounded-badge border px-2 py-0.5 font-mono text-xs font-medium transition-colors ${
        full ? 'w-full justify-between break-all px-3.5 py-2.5 text-left' : ''
      } ${toneClass}`}
    >
      <span>{full ? signature : shortAddress(signature)}</span>
      <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M6 4H12V10M12 4L4.5 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2.5 py-12 text-mute">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-primary" />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  )
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
    >
      <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 5V8.5M8 11H8.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span>{message}</span>
    </div>
  )
}

export function NoticeBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-accent/25 bg-accent-soft px-4 py-3 text-sm font-medium text-accent"
    >
      <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5.5 8.2L7.2 9.9L10.7 6.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{message}</span>
    </div>
  )
}

export function EmptyNote({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong/80 bg-raised/50 px-4 py-10 text-center text-sm text-mute">
      {message}
    </div>
  )
}

export const inputClass =
  'w-full rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-faint transition-colors hover:border-mute/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

export const buttonPrimaryClass =
  'inline-flex items-center justify-center rounded-control bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-50'

export const buttonSecondaryClass =
  'inline-flex items-center justify-center rounded-control border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-mute/50 hover:bg-raised disabled:cursor-not-allowed disabled:opacity-50'
