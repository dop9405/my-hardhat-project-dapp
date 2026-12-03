# Hardhat + ethers project

## Project layout

```
contracts/        Solidity source files (*.sol) and unit tests (*.t.sol)
test/             TypeScript integration tests and Solidity unit tests (*.sol)
ignition/         Hardhat Ignition deployment modules
scripts/          Standalone scripts run with `hardhat run`
hardhat.config.ts
```

## Working in this project

When writing or modifying tests, configuring `hardhat.config.ts`, or interacting with the network from TypeScript, invoke the **`hardhat`** skill. It covers Solidity and TypeScript testing, how to choose between them, `forge-std` cheatcodes, the `network.create()` API, `networkHelpers`, and the compile-then-typecheck workflow. The skill itself points to the matching `hardhat-toolbox-*` skill for toolbox-specific guidance (signers, contract interaction, assertions).

## Docs

- Hardhat 3 — https://hardhat.org/llms.txt
- ethers.js — https://docs.ethers.org/v6/

## 이 앱

설문광장은 홈에서 Factory의 전체 설문을, 설문 화면에서 지갑 응답을, 결과 화면에서 공개 집계를 보여 준다. 새 설문 화면은 거래 확정 후 이미지와 설문 정보를 저장하며, 실패하면 생성 거래 해시로 저장만 재시도한다.
Supabase 설문 표에는 체인에서 확인한 생성 정보와 선택적 공개 표지 경로를 둔다. 응답 원본은 체인에 있고 Supabase에 복제하지 않는다.
기존 Hardhat 설정과 테스트를 유지하고 Sepolia를 우선 사용한다. 검증한 영수증 없이 Factory 주소나 Vercel 주소를 기록하지 않는다. 실제 연결과 제출 상태는 `DEPLOYMENT.md`에 기록한다.
Vercel용 설문 함수는 Node 요청 처리기를 내보내며, 서버 모듈의 상대 경로에는 빌드 후 확장자 `.js`를 쓴다.
