# 설문광장 · 블록체인 설문 기말 과제

Hardhat 3·ethers와 기존 `SurveyFactory.sol`, `Survey.sol`, 테스트를 바탕으로, 지갑에서 설문을 만들고 응답을 제출하며 결과를 확인하는 앱입니다. 선택지 범위를 벗어난 답만 컨트랙트에서 추가로 거절합니다. 원본 조사와 실제 배포 상태는 [제출 체크리스트](DEPLOYMENT.md)를 참고하세요.

## 실행 및 확인

Node.js 22.13 이상 또는 24, npm이 필요합니다.

```sh
npm ci
npm test
npm run test:app
npm run build
npm run dev
```

`npm run test:app`은 실제 로컬 Hardhat 체인과 PostgreSQL 호환 엔진(PGlite)에 적용한 마이그레이션을 사용합니다. Supabase REST/Storage는 테스트 대역입니다. Chromium과 Playwright가 이미 설치되어 있다면 `node --import tsx test-app/browser.mts`로 화면의 생성·저장 재시도·응답·결과 흐름을 재현할 수 있습니다. 모듈이 전역 설치됐다면 `PLAYWRIGHT_MODULE`에 모듈 경로를 지정하세요.

## 수업 키워드와 연결 지점

| 과제 항목 | 구현 위치와 흐름 |
| --- | --- |
| Drizzle setup, survey schema | `drizzle.config.ts`, `db/schema.ts`: 체인·Factory·설문 주소 기본 키, 생성 거래 중복 방지, 질문 JSON, 표지 경로, RLS |
| Migration | `npm run db:generate -- --name <이름>` → `supabase/migrations/`에 SQL과 Drizzle 스냅샷. 최초 SQL은 설문 표·권한·Storage 버킷을 함께 만듭니다. |
| Supabase 타입 생성 | `SUPABASE_PROJECT_REF`를 설정한 뒤 `npm run db:types`. Supabase CLI의 생성 결과로 `db/supabase.types.ts`를 교체합니다. 연결 전 파일은 스키마와 맞춘 초기 타입입니다. |
| React Router action handler, 폼 데이터 | `src/routes.tsx`, `src/actions.ts`: `<Form method="post">` → `request.formData()` → 필드 검증·지갑 거래 → 목록/상세/결과 이동 |
| 파일 업로드와 survey insert | `server/app.ts`, `server/metadata.ts`: 생성 영수증과 생성자 서명 검증 → 선택 표지 업로드 → Supabase 설문 행 삽입. 텍스트와 질문은 폼의 복사본을 믿지 않고 체인에서 다시 읽습니다. |

## Supabase 연결

1. 사용할 프로젝트를 선택하고 마이그레이션을 적용합니다.

   ```sh
   supabase link --project-ref <프로젝트_REF>
   supabase db push --dry-run
   supabase db push
   SUPABASE_PROJECT_REF=<프로젝트_REF> npm run db:types
   ```

2. `.env.example`을 복사한 `.env` 또는 실행 환경에 `SUPABASE_URL`과 `SUPABASE_SERVICE_ROLE_KEY`를 설정합니다. 서비스 키는 서버 전용입니다. 공개 표지는 JPG·PNG·WebP, 최대 3 MiB입니다. 익명 사용자는 설문 표에 직접 쓰거나 파일을 직접 올릴 수 없습니다.
3. 생성 거래가 성공했으나 저장에 실패하면 **저장 다시 시도**에 같은 거래 해시와 같은 지갑을 사용합니다. 원래 표지를 저장하려면 같은 파일을 다시 골라 주세요. 같은 거래는 한 행만 만들며, 같은 파일은 다시 업로드하지 않습니다. 체인과 저장소 사이의 쓰기는 원자적이지 않아, 실패 후 재시도하지 않으면 표지 파일만 남을 수 있습니다.

## SurveyFactory 배포 및 Sepolia 연결

1. `.env`에 `SEPOLIA_RPC_URL`과 가스비를 낼 테스트 ETH가 있는 **Sepolia 전용 지갑**의 `SEPOLIA_PRIVATE_KEY`를 설정합니다. 배포용 개인키는 웹 호스팅에 설정하지 않습니다. 보상 최소값은 `.env.example`의 테스트넷 기본값을 사용하거나 배포 전에 바꿉니다.
2. `npm run deploy:factory`를 실행합니다. 배포 스크립트는 체인 ID `11155111`을 확인한 다음에만 거래를 보내고, 성공 영수증과 컨트랙트 코드를 확인한 뒤 주소·거래 해시·블록을 출력합니다. 실제 출력만 `DEPLOYMENT.md`에 기록합니다.
   로컬 검증에는 `npx hardhat node`를 켜고 `npx hardhat run scripts/deploy-survey-factory.ts --network localhost`를 사용합니다. 앱에는 `CHAIN_ID=31337`과 로컬 `CHAIN_RPC_URL`을 설정합니다. Hardhat 기본 테스트 지갑은 로컬에만 사용하세요.
3. 실제 Sepolia 배포 주소를 `SURVEY_FACTORY_ADDRESS`에 설정하고 `CHAIN_ID=11155111`을 사용합니다. 앱은 Factory에서 목록을 읽고, 지갑은 생성·응답에만 거래를 보냅니다. 응답은 주소와 함께 공개되므로 개인정보를 입력하지 마세요. 현재 보상 전송 구현은 기존 `transfer`를 유지하므로 수신 제약이 있는 컨트랙트 지갑보다 일반 지갑을 사용하세요. 실자산용으로 감사된 컨트랙트가 아닙니다.

## Vercel 제출

Vercel에서 이 GitHub 저장소의 제출 브랜치 `feat/survey-final`을 가져오고 Vite 설정을 사용합니다. `vercel.json`은 설문 상세·결과 주소로 직접 접속해도 앱을 열도록 설정합니다. Vercel의 환경 변수에 [확인된 Sepolia 배포 값](DEPLOYMENT.md#현재-sepolia-배포로-앱-설정하기)과 아래 Supabase 값을 추가합니다.

- `SUPABASE_URL`: `https://ruwmejvcauqjyranrelv.supabase.co`.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase `survey-plaza`의 **Settings → API Keys → Secret keys**에 있는 서버 전용 키. 채팅·소스·공개 환경 변수에 넣지 않습니다.
- `SEPOLIA_PRIVATE_KEY`와 `SUPABASE_ACCESS_TOKEN`은 Vercel에 추가하지 마세요.

배포 성공 후 실제 생성된 URL만 제출합니다. 해당 사이트의 `/api/surveys?config=1`에서 체인 이름·ID와 Factory 주소, Supabase 설문 표 조회 성공 여부를 확인할 수 있습니다. 실제 Storage/insert 확인은 표지가 포함된 테스트 설문을 한 번 생성해 별도로 합니다.
