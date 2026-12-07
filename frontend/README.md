# 대조 (Daejo) — 선적 증빙 에스크로 (Proof-gated export escrow) · 웹

> 해외 바이어 · 주문 개설자(수출 대행) · 수출자 3자 플로우를 담은 React SPA. 수출 선금 예치부터 선적 서류(상업송장 + 운송장) 심사·집행·정산까지의 과정을 트랜잭션 링크와 함께 보여줍니다.

**부산 블록체인 해커톤 2026 제출작** · 백엔드는 같은 저장소의 [`backend/`](../backend) · 2026년 7~8월 GCP × Solana AI Agentic Hacks KR에 냈던 프로젝트([원본 저장소](https://github.com/SSALMUK-COMPOSE-COFFEE/gcp-solana-ai-agentic-hacks-kr-frontend))를 이어서 개발합니다. 당시 대상은 팬덤 공동 모금이었고, 같은 구조를 수출 선금에 적용했습니다(루트 [README](../README.md)의 「이 프로젝트의 이력」)

라우트 경로·API 메서드·타입 이름은 이전 대상의 것을 그대로 씁니다. 이 문서에서 `campaign`은 주문, `contribute`는 선금 입금, `vendor`는 수출자, `dashboard`는 주문 개설자 화면을 가리킵니다.

| | |
|---|---|
| 서비스 | [https://daejo.ssalhub.xyz](https://daejo.ssalhub.xyz) (Solana devnet, 2026-12-08부터). 2026년 8월 대회 때의 `https://chongdae.hajin.xyz` 는 운영하지 않습니다 |
| 스택 | React 19 · Vite 7 · TypeScript 5.8 · Tailwind CSS v4 · React Router 7 |
| 배포 | nginx 정적 서빙 컨테이너. 8월 대회 때는 Google Cloud Run + 글로벌 HTTPS 로드밸런서에 올렸습니다 |

런타임 의존성은 5개입니다 — `react`, `react-dom`, `react-router-dom`, `qrcode.react`, `pretendard`. Solana 지갑 어댑터 라이브러리를 쓰지 않고 `window.solana` 프로바이더를 직접 다룹니다(번들 크기 98KB gzip).

---

## 1. 빠르게 실행하기

### 백엔드 없이 (mock 모드)

UI만 훑어보려면 백엔드가 필요 없습니다. `src/api/mock.ts`가 37개 API 메서드 전체를 인메모리로 구현하고 있어, 주문 생성·선금 입금·심사·정산까지 전부 동작합니다.

```bash
npm install
cp .env.example .env        # VITE_API_MODE=mock 그대로 두면 됩니다
npm run dev
```

→ http://localhost:5173

mock 모드에서는 지갑 확장 프로그램 없이도 지갑 연결/서명이 통과하고, Solana Pay 결제는 약 8초 후 자동으로 확정 처리됩니다.

### 백엔드에 붙여서 (real 모드)

```bash
npm install
cat > .env <<'EOF'
VITE_API_MODE=real
VITE_API_BASE_URL=http://localhost:8090
EOF
npm run dev
```

`http://localhost:8090`은 `backend/`의 docker compose 기준 포트입니다. 아래 예시들의 `https://chongdae.hajin.xyz/api`는 8월 대회 때 쓰던 주소이며 지금은 응답하지 않습니다. 배포할 주소로 바꿔 쓰세요. 현재 라이브 데모(`https://daejo.ssalhub.xyz`)는 `docker-compose.live.yml`로 띄웁니다. 웹 컨테이너가 화면을 서빙하고 `/api/`를 백엔드 `api` 컨테이너로 넘깁니다(`nginx.live.conf`). 백엔드 compose가 먼저 떠 있어야 합니다.

```bash
docker compose -f docker-compose.live.yml up -d --build
```

> real 모드에서 **지갑 연결·선금 결제에는 Phantom 등 Solana 지갑 확장이 필요**합니다. 주문 생성은 지갑 연결이 선행돼야 하고, 선금 입금은 devnet USDC가 있어야 실제로 확정됩니다.

### npm 스크립트

| 명령 | 설명 |
|---|---|
| `npm run dev` | Vite 개발 서버 (5173) |
| `npm run build` | `tsc` 타입 체크 후 `dist/`로 프로덕션 빌드 |
| `npm run preview` | 빌드 결과물 로컬 서빙 |

---

## 2. ⚠️ 환경변수는 빌드 타임에 인라인됩니다

Vite는 `VITE_*` 값을 **빌드 시점에 번들에 박아 넣습니다.** 컨테이너를 띄울 때 환경변수를 바꿔도 반영되지 않습니다. **API 주소가 바뀌면 반드시 재빌드해야 합니다.**

| 변수 | 값 | 기본값 |
|---|---|---|
| `VITE_API_MODE` | `mock` \| `real` | `mock` |
| `VITE_API_BASE_URL` | 백엔드 API 베이스 URL | `/api` (미지정 시). `Dockerfile`의 빌드 인자 기본값은 `http://localhost:8000` |

`VITE_API_MODE`가 정확히 `real`이 아니면 mock으로 폴백합니다 (`src/api/index.ts`).

### Docker로 빌드

`Dockerfile`은 두 값을 **빌드 인자**로 받습니다. 인자를 넘기지 않으면 mock 모드로 빌드되니 주의하세요.

```bash
docker build \
  --build-arg VITE_API_MODE=real \
  --build-arg VITE_API_BASE_URL=https://chongdae.hajin.xyz/api \
  -t chongdae-web:latest .

docker run --rm -p 8080:80 chongdae-web:latest
```

또는 compose로:

```bash
VITE_API_MODE=real VITE_API_BASE_URL=https://chongdae.hajin.xyz/api \
  docker compose --profile prod up --build
```

---

## 3. 화면 구성

| 경로 | 화면 | 역할 |
|---|---|---|
| `/` | 주문 목록 | 선금 예치 진행률·상태·마감, 상태 필터 |
| `/campaign/:id` | 공개 주문 상세 | 에이전트 판단 로그, 정산 현황, AI 심사 영수증, 바이어별 정산 — **로그인 없이 누구나 감사 가능** |
| `/campaign/:id/contribute` | 선금 입금 | Solana Pay QR 발급 → 2초 폴링으로 온체인 확정 감지 |
| `/campaign/new` | 주문 생성 | 최소 주문액·마감 + **집행 정책**(단가/총액 한도, AI 심사 예산, 초과 입금 스케일링) + 주문 품목(발주 수량) |
| `/dashboard` | 주문 개설자 대시보드 | 에이전트 크루 상태, 선적 서류 목록, **AI 심사 실행**, 조기 마감, 판단·집행 로그 |
| `/vendors` | 수출자 목록 · 등록 | 등록 시 API 키 1회 발급 |
| `/vendor/console` | 수출자 콘솔 | API 키 인증 → 선적 서류(상업송장 + 운송장) PDF 제출 |
| `/me` | 마이페이지 | 프로필, **지갑 연결(SIWS)**, 선금 입금 내역, cNFT 입금 증서 자리(발행은 미구현) |
| `/login`, `/signup` | 인증 | 이메일 + 비밀번호 / 지갑 서명 로그인 |

모든 온체인 트랜잭션에는 Solana Explorer 링크가 붙습니다.

---

## 4. 코드 구조

```
src/
  api/
    types.ts      ApiClient 인터페이스 (37개 메서드) + 도메인 타입
    index.ts      VITE_API_MODE에 따라 real/mock 선택
    real.ts       실제 HTTP 클라이언트 — 401 시 refresh 토큰으로 1회 자동 재시도
    mock.ts       인메모리 구현 — 백엔드 없이 전 플로우 재현
    token.ts      access/refresh 토큰 저장소
  pages/          10개 화면
  components/
    Layout.tsx    헤더 · 푸터 · 라우터 아울렛
    ui.tsx        Card · Spinner · ErrorNote · 상태 배지 등 공용 프리미티브
    ErrorBoundary.tsx
  store/auth.tsx  인증 컨텍스트 (로그인 상태, 사용자 정보)
  lib/
    wallet.ts     window.solana 연결 · nonce 서명
    base58.ts     서명 인코딩 (의존성 없이 직접 구현)
    format.ts     USDC raw units ↔ 표시 금액 변환
```

**API 레이어가 인터페이스 하나로 통일돼 있는 것**이 이 코드베이스의 핵심입니다. 화면은 `ApiClient`만 알고, mock/real 교체는 `src/api/index.ts` 한 줄에서 끝납니다. 덕분에 백엔드 없이도 전체 UX를 개발·시연할 수 있었습니다.

**금액은 전부 raw units(6 decimals)로 다룹니다.** 표시 직전에만 `format.ts`로 변환하며, 부동소수점 오차를 피하기 위해 계산은 정수로만 합니다.

---

## 5. Cloud Run 배포 (2026년 8월 대회 당시)

현재는 운영하지 않는 배포의 기록입니다.

```bash
REG=asia-northeast3-docker.pkg.dev/<PROJECT>/chongdae

docker build --platform linux/amd64 \
  --build-arg VITE_API_MODE=real \
  --build-arg VITE_API_BASE_URL=https://chongdae.hajin.xyz/api \
  -t $REG/web:v1 .
docker push $REG/web:v1

gcloud run deploy chongdae-web \
  --image=$REG/web:v1 \
  --region=asia-northeast3 \
  --allow-unauthenticated \
  --port=80 --memory=256Mi --max-instances=2
```

당시에는 글로벌 HTTPS 로드밸런서가 앞에 서서 경로를 나눴습니다.

```
chongdae.hajin.xyz
  ├─ /       → chongdae-web  (frontend/ · nginx 정적 서빙)
  └─ /api/*  → chongdae-api  (백엔드 · 프리픽스 리라이트)
```

같은 오리진을 쓰므로 브라우저 CORS 프리플라이트가 발생하지 않았습니다. LB 설정(`url-map.yaml`)은 `backend/deploy/cloudrun/`에 있습니다.

`nginx.conf`는 SPA 폴백(`try_files $uri /index.html`)과 `/assets/` 불변 캐시 헤더만 담당합니다. API 프록시는 하지 않으므로, **이 컨테이너를 단독으로 띄우면 `VITE_API_BASE_URL`이 절대 URL이어야 합니다.**
