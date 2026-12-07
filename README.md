# 총대 (Chongdae) — 팬덤 에스크로 에이전트

> **신뢰하는 사람 → 검증하는 프로토콜**
> 총대의 '집행 버튼'을 없앤 팬덤 공동 프로젝트 플랫폼. 모금부터 집행·환불까지 Solana 에스크로가 보관하고, Gemini 에이전트가 정책대로 자율 집행합니다.

**부산 블록체인 해커톤 2026 (Busan Blockchain Hackathon 2026) 제출작**

## 무엇을 해결하나

생일카페·지하철 광고 같은 팬덤 공동 프로젝트는 '총대' 한 명이 대표로 모금하고 대표로 집행합니다. 모금액은 개인 계좌로 들어가고, 정산 공지는 스크린샷 몇 장이 전부이며, 벤더 견적서의 진위는 아무도 대조하지 않습니다.

총대는 총대에게서 집행 권한 자체를 제거합니다.

- 자금은 온체인 에스크로(PDA)가 보관합니다.
- 집행·환불 인스트럭션은 에이전트 권한 키로만 실행되고, 총대 서명으로는 실행되지 않습니다.
- 에이전트는 Gemini로 증빙 파일을 판독해 신고값과 대조하고, 승인하면 같은 요청 안에서 온체인 release까지 실행합니다.
- AI 심사비는 x402 결제 채널로 지불합니다.

## 저장소 구조

| 경로 | 내용 | 문서 |
| --- | --- | --- |
| [`backend/`](backend) | FastAPI 도메인 API, Node 온체인 사이드카(Anchor 클라이언트 · Solana Pay · x402), Anchor escrow 프로그램, E2E 데모 스크립트, 배포 매니페스트 | [backend/README.md](backend/README.md) |
| [`frontend/`](frontend) | 팬 · 총대 · 벤더 3자 플로우를 담은 React SPA | [frontend/README.md](frontend/README.md) |

## Solana

| | |
| --- | --- |
| 체인 | Solana devnet (캠페인 자금) · Solana mainnet (x402 AI 심사비) |
| Escrow 프로그램 | [`5QzRtGsFnLRmmMPygmSf5HkLP4cKzNbyMBtM2zx4cS2n`](https://explorer.solana.com/address/5QzRtGsFnLRmmMPygmSf5HkLP4cKzNbyMBtM2zx4cS2n?cluster=devnet) |
| 프로그램 소스 | [`backend/program/programs/escrow/src/lib.rs`](backend/program/programs/escrow/src/lib.rs) |

## 실행

백엔드와 프론트엔드를 각각 띄웁니다. 순서와 환경변수는 [backend/README.md](backend/README.md) 3절과 [frontend/README.md](frontend/README.md) 1절에 있습니다.

## 이 프로젝트의 이력

2026년 7~8월 GCP × Solana AI Agentic Hacks KR에 제출했던 프로젝트를 이어서 개발합니다. 당시 제출 상태는 원본 저장소에 그대로 남아 있습니다.

- [gcp-solana-ai-agentic-hacks-kr-backend](https://github.com/SSALMUK-COMPOSE-COFFEE/gcp-solana-ai-agentic-hacks-kr-backend)
- [gcp-solana-ai-agentic-hacks-kr-frontend](https://github.com/SSALMUK-COMPOSE-COFFEE/gcp-solana-ai-agentic-hacks-kr-frontend)

이 저장소의 첫 커밋들은 그 시점의 코드를 모노레포로 옮긴 것이고, 이후 커밋이 이번 해커톤에서 추가한 작업입니다.
