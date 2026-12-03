# 기말 과제 제출 체크리스트

## 원본 저장소 점검

대상: [`dop9405/my-hardhat-project-dapp`](https://github.com/dop9405/my-hardhat-project-dapp), 기준 `af01ab45eee60a8484e6561ae3325aeba38063ff`.

- 기존: Hardhat 3, ethers 6, Solidity 0.8.34 컴파일 설정, Sepolia 설정, `Survey.sol`, `SurveyFactory.sol`, Counter 예제, Solidity/Mocha 테스트.
- 누락: SurveyFactory 배포 스크립트·실배포 기록, 프런트엔드·라우트, Drizzle/Supabase 스키마·마이그레이션·타입 생성, 파일 업로드, Vercel 설정. 이 작업에서 코드를 추가했습니다.

## 확인 결과

| 항목 | 상태 |
| --- | --- |
| 기존 Hardhat 테스트 | 17개 통과 (Solidity 3개, Mocha 14개) |
| 앱 통합 테스트 | 3개 통과: 입력 검증, 마이그레이션·권한, 실제 로컬 체인에서 생성·서명·업로드·재시도·응답 집계 |
| 브라우저 검사 | 로컬 테스트 지갑으로 생성, 업로드, 저장 실패 후 새로고침·재시도, 목록, 응답·결과 및 새로고침 확인 |
| GitHub | `feat/survey-final` 푸시 완료. 구현 커밋 [`ce285e5`](https://github.com/dop9405/my-hardhat-project-dapp/commit/ce285e5), 제출 [PR #1](https://github.com/dop9405/my-hardhat-project-dapp/pull/1). |
| Vercel URL | 확인된 배포 없음 |
| Supabase | [`survey-plaza`](https://supabase.com/dashboard/project/ruwmejvcauqjyranrelv), 서울. 마이그레이션 `20261203054320` 적용 및 실제 프로젝트 타입 생성 완료. 앱의 원격 설문 표 조회와 표지 버킷 설정 확인. 원격 업로드·삽입은 아직 미실행. |
| 대상 체인 | Sepolia (`11155111`) |
| Sepolia SurveyFactory 주소/거래 해시 | 미배포. RPC 및 배포 지갑 설정 필요. |

### 실제 로컬 배포 영수증

아래 주소는 테스트 당시의 임시 Hardhat 로컬 체인에서만 확인했습니다. Sepolia 주소나 현재 공개 배포 주소가 아닙니다.

- 체인: Hardhat localhost (`31337`)
- SurveyFactory: `0x5FbDB2315678afecb367f032d93F642f64180aa3`
- 생성 거래: `0x1a4c6a0840470b33d44698be75b09d810dbfbf8d06841403d06d8111d9afb793`
- 블록 번호: `1`
