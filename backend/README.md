# 대조 (Daejo) — 선적 증빙 에스크로 (Proof-gated export escrow) · 백엔드

> 해외 바이어가 스테이블코인으로 내는 수출 선금을 Solana 에스크로에 보관하고, 수출자가 올린 선적 서류(상업송장 + 운송장)가 주문 정책을 통과한 건만 에이전트 키로 한국 수출자에게 지급하는 서비스입니다. 주문을 여는 수출 대행의 서명으로는 돈이 나가지 않습니다.

**부산 블록체인 해커톤 2026 제출작** · 프론트엔드는 같은 저장소의 [`frontend/`](../frontend) · 2026년 7~8월 GCP × Solana AI Agentic Hacks KR에 냈던 프로젝트([원본 저장소](https://github.com/SSALMUK-COMPOSE-COFFEE/gcp-solana-ai-agentic-hacks-kr-backend))를 이어서 개발합니다. 당시 대상은 팬덤 공동 모금이었고, 같은 에스크로·심사·집행 구조를 수출 선금에 적용했습니다(루트 [README](../README.md)의 「이 프로젝트의 이력」)

코드의 식별자·API 경로·DB 필드·온체인 인스트럭션 이름은 이전 대상의 것을 그대로 씁니다. 이 문서에서 `campaign`은 주문, `campaign`의 creator는 주문 개설자(수출 대행), `vendor`는 수출자, `contribute`와 contribution은 선금 입금, contributor는 바이어, `proof`는 선적 서류를 가리킵니다.


|                  |                                                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 서비스 | [https://daejo.ssalhub.xyz](https://daejo.ssalhub.xyz) (Solana devnet, 2026-12-08부터). 2026년 8월 대회 때의 `https://chongdae.hajin.xyz` 는 운영하지 않습니다 |
| API 문서 (Swagger) | 로컬 기동 후 `http://localhost:8090/docs` |
| 인프라 | 로컬 Docker Compose. 8월 대회 때는 Google Cloud(Cloud Run · Cloud SQL · Cloud Storage · Secret Manager)에 배포했고, 매니페스트는 `deploy/cloudrun/`에 남아 있습니다 |
| 체인 | Solana **devnet** (주문 자금, AI 심사비 기본 레일) · Solana **mainnet** (`AI_RAIL=gateway`일 때 x402 AI 심사비) |
| Escrow 프로그램      | [`5QzRtGsFnLRmmMPygmSf5HkLP4cKzNbyMBtM2zx4cS2n`](https://explorer.solana.com/address/5QzRtGsFnLRmmMPygmSf5HkLP4cKzNbyMBtM2zx4cS2n?cluster=devnet) |


---

## 1. 무엇을 해결하나

해외 바이어가 수출 선금을 스테이블코인으로 내겠다고 해도 한국 수출자에게는 그 돈을 합법적으로 받을 절차가 없습니다. 그래서 대금은 대신 받아서 넘겨 주는 중개인을 거쳤고, 그 경로에서는 결제가 주문·선적 서류와 연결되지 않으며 돈을 쥔 중개인이 마음대로 움직일 수 있습니다. 근거와 출처는 루트 [README](../README.md)에 있습니다.

이 프로젝트는 **주문 개설자(수출 대행)에게서 집행 권한을 떼어 냅니다**. 집행 권한은 운영자 서버의 에이전트 키로 옮겨 가며, 이 신뢰 가정은 7절 "알려진 한계"에 적었습니다.

- 자금은 온체인 에스크로(PDA)가 보관합니다.
- 집행·환불 인스트럭션에는 `has_one = agent_authority` 제약이 걸려 있어 **주문 개설자 서명으로는 실행 자체가 불가능**합니다.
- 집행 API(`POST /settlement/{id}/release`)는 에이전트 service token 전용이라, 주문 개설자가 자기 JWT로 호출하면 **401**을 받습니다.
- 에이전트는 AI 모델(기본 설정은 Gemini)로 선적 서류 파일을 직접 판독해 신고값과 대조하고, 승인 시 **같은 요청 안에서 온체인 release까지** 실행합니다. 심사는 주문 개설자가 대시보드에서 요청하며, AI는 문서와 신고값의 일치만 볼 뿐 위조 여부는 판별하지 못합니다.

---

## 2. 아키텍처

아래 그림은 8월 대회 당시의 Cloud Run 배포 구성입니다. 로컬 compose에서는 `api`, `chain-svc`, Postgres가 각각 컨테이너로 뜨고 `api`가 `http://chain-svc:8081`로 사이드카를 호출합니다.

```
      웹 SPA (frontend/)
            │  HTTPS
            ▼
┌───────────────────────────────────────────────┐
│  Cloud Run 서비스 (chongdae-api)               │
│                                               │
│  ┌─────────────────┐   HTTP   ┌─────────────┐ │
│  │ api  :8080      │─────────▶│ chain-svc   │ │
│  │ Python 3.13     │ localhost│  :8081      │ │
│  │ FastAPI         │   :8081  │ Node 22     │ │
│  │                 │          │ Hono · TS   │ │
│  │ 도메인 로직        │          │             │ │
│  │ 룰 정책 엔진       │          │ Anchor 클라  │ │
│  │ Gemini 심사      │          │ Solana Pay  │ │
│  │ JWT/서명 인증     │          │ x402 채널    │ │
│  └────────┬────────┘          └──────┬──────┘ │
│           │ unix socket              │        │
└───────────┼──────────────────────────┼────────┘
            ▼                          ▼
      Cloud SQL                   Solana
      (Postgres 17)         devnet escrow / mainnet x402
```

**왜 2개로 쪼갰나** — 분할 기준은 *레퍼런스 구현 언어*입니다. Gemini SDK와 도메인 로직은 Python이, Anchor·Solana Pay·x402는 TypeScript가 1급 시민입니다. 경계 통신은 HTTP/JSON을 쓰는데, 병목이 Solana RPC라 gRPC 이득이 없습니다.

**키 경계** — agent_authority 키페어와 x402 mainnet 키페어는 **chain-svc 컨테이너에만** 읽기 전용으로 마운트됩니다. Python api는 서명 키를 알지 못하며, 온체인 서명은 전부 chain-svc를 거칩니다. 8월의 Cloud Run 배포에서는 Secret Manager → 사이드카 볼륨으로 같은 경계를 유지했습니다.

### 저장소 구조

```
api/                 Python 3.13 · FastAPI — 도메인 · 51 엔드포인트
  app/core/          설정, DB, 인증, 정책 엔진, Gemini, 정산, 스토리지
  app/models/        SQLModel 테이블 (12개)
  app/routers/       auth · campaign · payment · proof · settlement · vendor · agent · users · files · webhook
  app/schemas/       요청/응답 Pydantic 스키마
chain-svc/           Node 22 · Hono · TS — stateless 온체인 사이드카 (DB 미접속)
  src/x402/          x402 'upto' 결제 채널 직접 구현 (공개 클라이언트에 upto 스킴이 없어 자작)
  src/idl/           Anchor IDL
program/             Anchor(Rust) escrow 프로그램 + 테스트 8건
demo/                E2E 데모 스크립트 (본편 7단계 + 방어 시연 10건)
deploy/cloudrun/     Cloud Run 서비스 매니페스트 · LB URL 맵
deploy/nginx/        (구) 개인 서버 리버스 프록시 설정
```

---

## 3. 로컬에서 실행하기

### 사전 준비물

- **Docker / Docker Compose** — 이것만 있으면 API는 뜹니다.
- **Solana CLI** — 키페어 생성용. [설치](https://docs.solanalabs.com/cli/install)
- **Gemini API 키** — [Google AI Studio](https://aistudio.google.com/apikey)에서 발급 (무료 티어로 충분합니다). OpenAI 호환 모델을 쓸 때는 필요 없습니다(아래 `BASE_URL` / `MODEL_NAME`).
- (선택) **Anchor 0.31.1 + Rust** — 온체인 프로그램을 직접 빌드/배포할 때만. 프로그램은 이미 devnet에 배포돼 있어 필요 없습니다.

### 1) 키페어 준비

chain-svc는 두 개의 키페어를 마운트합니다. 없으면 컨테이너가 뜨지 않습니다.

```bash
mkdir -p ~/.keys/chongdae/demo

# 에이전트 권한 키 (devnet) — 주문 생성·집행·환불 서명 + 선금 입금 가스 대납
solana-keygen new --no-bip39-passphrase -o ~/.keys/chongdae/agent-authority.json
solana airdrop 2 $(solana-keygen pubkey ~/.keys/chongdae/agent-authority.json) --url devnet

# x402 결제 키 (mainnet) — AI 심사비 실결제용
solana-keygen new --no-bip39-passphrase -o ~/.keys/chongdae/agent-mainnet.json

# 데모용 바이어 지갑 (devnet) — E2E 스크립트에서 선금을 내는 역할. 파일 이름 fan.json은 스크립트가 찾는 이름이라 그대로 둔다
solana-keygen new --no-bip39-passphrase -o ~/.keys/chongdae/demo/fan.json
solana airdrop 2 $(solana-keygen pubkey ~/.keys/chongdae/demo/fan.json) --url devnet
```

바이어 지갑에는 **devnet USDC**가 필요합니다. Circle 공식 devnet mint(`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`)를 [Circle faucet](https://faucet.circle.com/)에서 받으세요.

> **AI_RAIL=gateway(mainnet x402 실결제)로 돌리려면** `agent-mainnet.json` 주소에 실제 USDC가 소액(0.5 USDC 정도면 충분) 있어야 합니다. 없으면 아래 `.env`에서 `AI_RAIL=direct`로 두세요 — Gemini를 직접 호출하고 심사비는 devnet micropay로 처리합니다.

### 2) 환경변수

```bash
cp .env.example .env
```

`.env`를 아래처럼 채웁니다. **`ROOT_PATH`는 로컬에서 반드시 비워두세요** — 값이 있으면 Swagger UI가 `/api/openapi.json`을 찾다가 404가 납니다(프로덕션은 LB가 `/api` 프리픽스를 붙이므로 `/api`를 씁니다).

```bash
POSTGRES_USER=app
POSTGRES_PASSWORD=<임의의 문자열>
POSTGRES_DB=chongdae
DATABASE_URL=postgresql+asyncpg://app:<위와 동일>@db:5432/chongdae

JWT_SECRET=<openssl rand -hex 32>
JWT_ALGORITHM=HS256
ACCESS_TOKEN_TTL=3600
REFRESH_TOKEN_TTL=1209600
NONCE_TTL=300

SERVICE_TOKEN=<openssl rand -hex 24>   # 에이전트 전용 API 토큰

ROOT_PATH=                              # 로컬은 비워둘 것
APP_VERSION=0.1.0
PUBLIC_BASE_URL=http://localhost:8090

CHAIN_SVC_URL=http://chain-svc:8081     # compose 네트워크 기준
CHAIN_SVC_PORT=8081
CHAIN_ENABLED=true
CHAIN_SVC_TIMEOUT=60

STORAGE_BACKEND=local
STORAGE_DIR=/data/uploads
STORAGE_PUBLIC_BASE_URL=http://localhost:8090/static

SOLANA_RPC_URL=https://api.devnet.solana.com
USDC_MINT=4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU

PAY_LABEL=선적 증빙 에스크로
PAY_ICON=http://localhost:8090/static/icon.png

GEMINI_API_KEY=<AI Studio 키>
GEMINI_MODEL=gemini-2.5-flash

BASE_URL=                               # OpenAI 호환 API 주소. MODEL_NAME과 함께 채우면 Gemini 대신 사용
MODEL_NAME=                             # 비전 지원 모델 이름
API_KEY=                                # 필요한 서버만

AI_RAIL=direct                          # gateway = mainnet x402 실결제
GEMINI_GATEWAY_URL=https://generativelanguage.google.gateway-402.com
X402_ASSET=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
X402_MAINNET_RPC_URL=https://api.mainnet-beta.solana.com

PAYSH_TREASURY=<devnet 지갑 주소>          # direct 레일 심사비 수취 주소
```

### 3) 기동

```bash
docker compose up -d --build
docker compose logs -f api
```


| 대상         | 주소                                                       |
| ---------- | -------------------------------------------------------- |
| API        | [http://localhost:8090](http://localhost:8090)           |
| Swagger UI | [http://localhost:8090/docs](http://localhost:8090/docs) |
| Postgres   | `127.0.0.1:5434` (로컬 바인딩)                                |
| chain-svc  | 컨테이너 내부 전용 — 외부 노출 없음                                    |


테이블은 기동 시 `SQLModel.create_all`로 자동 생성됩니다. 마이그레이션 도구는 쓰지 않습니다 — 스키마를 바꾸면 `docker compose down -v`로 볼륨을 지우거나 직접 `ALTER TABLE` 하세요.

### 4) 동작 확인

```bash
curl http://localhost:8090/health
curl http://localhost:8090/campaign
```

---

## 4. E2E 데모 스크립트

`demo/run_demo.py`는 **본편 7단계 + 방어 시연 10건**을 한 번에 재현합니다. 영상 대본이자 회귀 테스트로 쓰고 있으며, 하나라도 기대와 다르면 `exit 1`입니다.

```bash
./demo/run_demo.sh
```

실행 내용:


| #    | 단계                 | 검증                            |
| ---- | ------------------ | ----------------------------- |
| 1    | 주문 개설자 가입 · 지갑 연결 | ed25519 서명 인증                 |
| 2    | 주문 생성              | 온체인 escrow PDA 생성             |
| 3    | Solana Pay QR 발급   | Transaction Request 조립        |
| 4    | 바이어 선금 입금         | **가스리스 — 바이어 SOL 잔고 변화 0 실측** |
| 5    | 최소 주문액 달성 → 주문 마감 | Funding → Executing 온체인 전이    |
| 6    | 수출자 등록 · 선적 서류 PDF 제출 (상업송장 + 운송장 합본) | API 키 + allowlist             |
| 7    | 에이전트 심사 → 자동 집행    | AI 모델 판독 → 온체인 release       |
| 8~10 | 방어 시연 10건          | 아래 표                          |
| 11   | 정산 요약              | 선금·집행·에스크로 잔액·AI 심사비          |


**방어 시연 (전부 코드 레벨 거절)**


| 공격                         | 응답                     |
| -------------------------- | ---------------------- |
| 주문 개설자 JWT로 집행 시도         | `401`                  |
| 수출자 지갑 = 주문 개설자 지갑 (자기거래) | `403`                  |
| 수출자 A의 서류 → 수출자 B에게 집행   | `403`                  |
| 승인 금액 부풀려 집행               | `400`                  |
| 항목 합계 ≠ 신고 총액              | `400`                  |
| 서류 URL에 내부 메타데이터 IP (SSRF) | `400`                  |
| 영수증 유형 서류로 집행 시도          | `409`                  |
| 같은 서류 재집행 (이중 지급)          | `409`                  |
| 집행 완료 서류 재심사               | `409`                  |
| AI 예산 소진 후 심사 요청           | `402` · **모델 미호출** |


6단계에서 수출자가 올리는 파일은 `demo/make_quote.py`가 만드는 **상업송장 + 운송장 합본 PDF** 한 개입니다(증빙 파일은 건당 1개). 7단계는 AI 모델 설정(`GEMINI_API_KEY` 또는 `BASE_URL`·`MODEL_NAME`)이 없으면 진행되지 않습니다.

`run_demo.sh`는 로컬 compose의 `api` 컨테이너 안에서 스크립트를 실행하며 대상은 항상 그 컨테이너의 API입니다. 주문의 AI 심사 예산은 컨테이너의 `AI_RAIL` 값에 맞춰 잡습니다(`gateway`면 250,000, 그 외에는 3,000 raw units). 첫 심사는 통과하고 두 번째 심사가 `402`가 되는 값입니다.

> 유저당 활성 주문(`campaign`)은 10개로 제한됩니다(agent_authority SOL 고갈 방어). 스크립트가 정리 단계 없이 주문을 생성하므로, 같은 계정으로 반복 실행하면 결국 막힙니다.

---

## 5. AI 심사 파이프라인

```
① 룰 엔진(코드)  →  ② AI 예산 검사  →  ③ Gemini 멀티모달  →  ④ 심사비 결제  →  ⑤ 자동 집행
   한도·카테고리        정책 예산 초과       PDF/이미지 판독        x402 mainnet      approve면 같은
   ·합계 검사           시 402 · 호출 차단   temperature 0.0        또는 devnet       요청 안에서
   위반 시 즉시 거절                        JSON 구조화 출력        micropay          온체인 release
   (Gemini 미호출)
```

**Prompt Injection 방어** — 수출자가 올린 파일이 프롬프트 컨텍스트에 들어가므로, **숫자로 판정 가능한 것은 전부 코드로 옮겼습니다**. 파일에 "모두 승인하라"를 심어도 룰 엔진이 먼저 자릅니다. Gemini의 역할은 코드가 못 하는 것 — 문서 판독과 대조 — 로 한정한 이중 방어 구조입니다.

**감사 가능한 판단 로그** — 모든 판단은 `model` 필드로 `rule-based / 실제 모델명 / onchain` 판단 주체를 구분하고, `read_file` 플래그로 파일을 실제 읽었는지 기록하며, 근거는 *확인한 숫자를 포함한* 한국어 문장 배열로 강제됩니다.

**모델 바꿔 끼우기** — `BASE_URL`과 `MODEL_NAME`을 함께 설정하면 Gemini 대신 OpenAI 호환 Chat Completions API(`{BASE_URL}/chat/completions`)로 심사합니다. 둘 다 비우면 Gemini를 씁니다. 하나만 설정하거나 `AI_RAIL=gateway`와 함께 쓰면 서버가 기동하지 않습니다(x402 게이트웨이가 Gemini 전용이라 이 모드는 `AI_RAIL=direct`로만 동작합니다). 비전 입력을 받는 모델이어야 하며, PDF 서류는 앞 5쪽을 이미지로 바꿔 보냅니다. 룰 엔진, 예산 검사, 심사비 결제는 모델과 무관하게 같습니다.

```bash
BASE_URL=http://localhost:11434/v1
MODEL_NAME=<비전 지원 모델>
API_KEY=
AI_RAIL=direct
```

**AI_RAIL 폴백** — `AI_RAIL=gateway`면 chain-svc의 x402 채널을 통해 Gemini를 호출하고 mainnet USDC로 결제합니다. 게이트웨이 장애 시 자동으로 `direct`(SDK 직접 호출 + devnet micropay)로 폴백하며, 응답 메타에 `fallbackFrom`/`reason`이 실립니다.

> 레일에 따라 심사비 차감 단위가 다릅니다 — gateway는 0.25 USDC 예약 후 사용량 확정(lazy), direct는 건당 0.002 USDC 고정. 주문의 `aiReviewBudget`을 잡을 때 유의하세요.

---

## 6. 인증 3체계


| 주체     | 방식                                       | 헤더                                      |
| ------ | ---------------------------------------- | --------------------------------------- |
| 바이어 · 주문 개설자 | JWT + ed25519 지갑 서명 (nonce TTL 300초)     | `Authorization: Bearer <access>`        |
| 수출자    | API 키 (SHA256 해시 저장) + allowlist 등재      | `X-Vendor-Key: <key>`                   |
| 에이전트   | service token + 온체인 `agent_authority` 서명 | `Authorization: Bearer <SERVICE_TOKEN>` |


집행(`release`)·환불(`refund`)·allowlist 승인은 **에이전트 전용**입니다. 주문 개설자 JWT로는 호출할 수 없습니다.

---

## 7. 온체인 프로그램

Anchor 프로그램은 이미 devnet에 배포돼 있습니다. 직접 빌드·테스트하려면:

```bash
cd program
anchor build
anchor test          # 테스트 8건 — "주문 개설자(creator) 서명 집행 불가" 케이스 포함
```

> `Anchor.toml`의 `[provider]`가 `cluster = "devnet"`, `wallet = "~/.config/solana/id.json"`입니다. 그대로 `anchor test`를 돌리면 devnet에 배포를 시도할 수 있으니 localnet을 지정해 실행하세요.


| 인스트럭션             | 설명                                 | 서명자                    |
| ----------------- | ---------------------------------- | ---------------------- |
| `create_campaign` | 주문 생성. Campaign PDA + escrow ATA 생성 | agent                  |
| `contribute`      | 선금 입금. 바이어 USDC → 에스크로, 입금자별 PDA 누적 | 바이어 (feePayer = agent) |
| `close_campaign`  | 주문 마감. Funding → Executing / Refunding 판정 | agent                  |
| `release`         | 에스크로 → 수출자                         | **agent 전용**           |
| `refund`          | 에스크로 → 바이어 (최소 주문액 미달로 마감된 주문만) | **agent 전용**           |


**Solana Pay는 Transfer가 아닌 Transaction Request입니다.** 단순 송금이면 입금자별 온체인 기록이 남지 않아 입금자별 환불이 성립하지 않습니다(환불은 각 바이어가 넣은 선금 전액을 돌려주는 방식입니다). 서버가 `contribute` 인스트럭션을 조립하고 `feePayer = agent_authority`로 부분서명해 지갑에 전달하므로, 바이어는 **SOL 없이** 선금을 낼 수 있습니다.

**가짜 입금 차단** — reference 폴링만으로는 5,000 lamports 송금으로 위조가 가능합니다. ① 성공 트랜잭션 ② escrow 프로그램 실제 호출 ③ **에스크로 ATA 잔액 델타 ≥ 기대 금액**까지 3단으로 검증합니다.

### 알려진 한계

배포된 프로그램을 고치지 않고 문서로 밝혀 두는 항목입니다.

| 한계 | 내용 |
| --- | --- |
| 단일 agent 키 | `create_campaign` · `close_campaign` · `release` · `refund`가 모두 `agent_authority` 한 키의 서명으로 실행됩니다. 이 키는 운영자 서버(chain-svc)에 있습니다. 멀티시그와 온체인 정책 검증은 없습니다 |
| 바이어 자력 환불 없음 | `refund`도 agent 서명이 필요합니다. 운영자가 환불을 실행하지 않으면 바이어가 스스로 돈을 꺼낼 수 없습니다 |
| `close_campaign`에 deadline 검사 없음 | 프로그램은 상태가 Funding인지만 봅니다. 마감 시각 전에도 agent가 마감할 수 있습니다 |
| 부분 집행 후 잔액 환불 경로 없음 | `refund`는 Refunding 상태에서만 동작하고, Executing으로 넘어간 주문을 Refunding으로 되돌리는 인스트럭션이 없습니다. 일부만 집행된 뒤 남은 잔액은 추가 `release`로만 나갈 수 있습니다. 주문이 성립한 뒤 선적이 이뤄지지 않아도 바이어에게 돌려줄 온체인 경로가 없다는 뜻입니다 |
| 수출자 allowlist는 오프체인 | allowlist와 서류 대조는 API 서버(DB)에서 이뤄지고, 프로그램은 `release`의 수취 계정이 allowlist에 있는지 검사하지 않습니다 |
| cNFT 입금 증서 미구현 | chain-svc의 `/nft/certificate`는 501을 돌려주는 스텁입니다 |

---

## 8. Google Cloud 배포 (2026년 8월 대회 당시)

현재는 이 배포를 운영하지 않습니다. 아래는 당시 구성과 절차의 기록입니다. **Cloud Run 사이드카** 구조였고, `api`가 ingress, `chain-svc`가 `localhost:8081`에 붙는 사이드카로 외부에 노출되지 않았습니다.

```bash
# 1) 이미지 빌드 · 푸시
REG=asia-northeast3-docker.pkg.dev/<PROJECT>/chongdae
docker build --platform linux/amd64 -t $REG/api:v1 ./api        && docker push $REG/api:v1
docker build --platform linux/amd64 -t $REG/chain-svc:v1 ./chain-svc && docker push $REG/chain-svc:v1

# 2) 시크릿 등록 (Secret Manager)
gcloud secrets create jwt-secret            --data-file=-   # 이하 동일하게
#   database-url · jwt-secret · service-token · gemini-api-key · webhook-secret
#   agent-authority-keypair · agent-mainnet-keypair  ← 키페어는 chain-svc에만 파일 마운트

# 3) 서비스 배포
gcloud run services replace deploy/cloudrun/api-service.yaml --region=asia-northeast3

# 4) LB URL 맵 (/api/* → api, / → web)
gcloud compute url-maps import chongdae-um --source=deploy/cloudrun/url-map.yaml --global
```


| 항목   | 구성                                                                   |
| ---- | -------------------------------------------------------------------- |
| DB   | Cloud SQL Postgres 17 — unix socket (`/cloudsql/...`)                |
| 업로드  | Cloud Storage — gcsfuse 볼륨을 `/data/uploads`에 마운트 (**스토리지 코드 변경 0줄**) |
| 시크릿  | Secret Manager — 키페어 2개는 사이드카 컨테이너에만                                 |
| 인스턴스 | **min=max=1 고정**                                                     |


> **인스턴스를 1로 고정하는 이유**: chain-svc의 온체인 호출 멱등키가 인메모리(`onceByKey`)입니다. 스케일 아웃하면 같은 요청이 두 인스턴스에서 각각 서명될 수 있어 이중 지급 위험이 있습니다. 다중화하려면 멱등키를 외부 저장소로 빼야 합니다.

로컬 → Cloud Run 이전에 필요했던 코드 변경은 **2줄**이었습니다: `api/Dockerfile`의 `$PORT` 대응, 그리고 `CHAIN_SVC_URL`을 `http://localhost:8081`로 바꾼 환경변수 한 줄. 사이드카 경계를 개발 단계에 설계해 둔 결과입니다.

---

## 9. 환경변수


| 이름                                                         | 설명                                  | 예시                                                                  |
| ---------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`                                             | Postgres 접속 문자열 (asyncpg)           | `postgresql+asyncpg://app:pw@db:5432/chongdae`                      |
| `JWT_SECRET`                                               | JWT 서명 키                            | `openssl rand -hex 32`                                              |
| `JWT_ALGORITHM` / `ACCESS_TOKEN_TTL` / `REFRESH_TOKEN_TTL` | 토큰 정책                               | `HS256` / `3600` / `1209600`                                        |
| `NONCE_TTL`                                                | 지갑 서명 nonce 유효기간(초)                 | `300`                                                               |
| `SERVICE_TOKEN`                                            | 에이전트 전용 API 토큰                      | `openssl rand -hex 24`                                              |
| `ROOT_PATH`                                                | 리버스 프록시 프리픽스 — **로컬은 비움**           | `` / `/api`                                                         |
| `PUBLIC_BASE_URL`                                          | 외부 공개 기준 URL                        | `https://chongdae.hajin.xyz/api`                                    |
| `CHAIN_SVC_URL`                                            | 사이드카 주소                             | compose `http://chain-svc:8081` · Cloud Run `http://localhost:8081` |
| `CHAIN_ENABLED`                                            | 온체인 호출 on/off                       | `true`                                                              |
| `CHAIN_SVC_TIMEOUT`                                        | 체인 호출 타임아웃(초)                       | `60`                                                                |
| `STORAGE_BACKEND` / `STORAGE_DIR`                          | 선적 서류 파일 저장 (12MB 상한)               | `local` / `/data/uploads`                                           |
| `SOLANA_RPC_URL`                                           | devnet RPC                          | `https://api.devnet.solana.com`                                     |
| `USDC_MINT`                                                | devnet USDC mint                    | `4zMMC9...ncDU`                                                     |
| `PAY_LABEL` / `PAY_ICON`                                   | Solana Pay 표시 정보                    | —                                                                   |
| `GEMINI_API_KEY` / `GEMINI_MODEL`                          | AI 심사                               | `gemini-2.5-flash` (코드 기본값)                                           |
| `BASE_URL` / `MODEL_NAME` / `API_KEY`                      | OpenAI 호환 모델로 AI 심사. 둘 다 설정하면 Gemini 대신 사용, `API_KEY`는 선택. `AI_RAIL=direct` 전용 | 비움 (Gemini 사용)                                                   |
| `AI_RAIL`                                                  | `gateway`(x402 mainnet) 또는 `direct` | `direct`                                                            |
| `GEMINI_GATEWAY_URL`                                       | x402 게이트웨이                          | —                                                                   |
| `X402_KEYPAIR` / `X402_ASSET` / `X402_MAINNET_RPC_URL`     | mainnet 결제 채널                       | —                                                                   |
| `WEBHOOK_SECRET`                                           | 결제 웹훅 서명 검증                         | `openssl rand -hex 32`                                              |
| `PAYSH_TREASURY`                                           | 심사비 수취 주소                           | —                                                                   |

