import { redirect } from 'react-router';
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';
import { HASH_RE, imageFrom, parseDraft } from '../shared/surveys';
import type { SurveyList, SurveyResponse } from '../shared/surveys';

export const pendingKey = 'survey-plaza:pending-creation:v1';
export type ActionError = { error: string; hash?: string };

async function api<T>(query = '', init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/surveys${query}`, init);
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || '요청을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  return result;
}

export function loadList({ request }: LoaderFunctionArgs) {
  const page = new URL(request.url).searchParams.get('page') ?? '1';
  return api<SurveyList>(`?page=${encodeURIComponent(page)}`, { signal: request.signal });
}

export function loadConfig({ request }: LoaderFunctionArgs) {
  return api<Pick<SurveyList, 'chain' | 'metadata'>>('?config=1', { signal: request.signal });
}

export function loadSurvey({ params, request }: LoaderFunctionArgs) {
  return api<SurveyResponse>(`?address=${encodeURIComponent(params.address ?? '')}`, { signal: request.signal });
}

export async function createSurveyAction({ request }: ActionFunctionArgs) {
  let hash: string | undefined;
  try {
    const form = await request.formData();
    const cover = imageFrom(form);
    const recovery = form.get('intent') === 'recover';
    const draft = recovery ? undefined : parseDraft(form);
    const inputHash = String(form.get('hash') ?? '').trim();
    if (recovery && !HASH_RE.test(inputHash)) throw Error('유효한 생성 거래 해시(0x로 시작하는 66자)를 입력해 주세요.');
    if (recovery) hash = inputHash;
    const { chain, metadata } = await api<Pick<SurveyList, 'chain' | 'metadata'>>('?config=1');
    if (!chain) throw Error('아직 설문을 만들 수 없어요. Factory 연결 상태를 확인해 주세요.');
    if (metadata !== 'connected') throw Error('저장소에 연결되지 않았어요. 연결이 복구되면 다시 시도해 주세요.');
    const wallet = await import('./wallet');
    const pool = draft ? wallet.validatePool(String(form.get('pool') ?? ''), draft.targetNumber, chain) : undefined;
    const signer = await wallet.connectWallet(chain);
    if (draft && pool !== undefined) {
      const tx = await wallet.publishSurvey(signer, chain, draft, pool);
      hash = tx.hash;
      try { sessionStorage.setItem(pendingKey, hash); } catch { /* Storage unavailable */ }
      const receipt = await tx.wait(1, 90_000);
      if (!receipt || receipt.status !== 1) throw Error('생성 거래를 확인하지 못했어요. 거래 상태를 확인한 뒤 저장만 다시 시도해 주세요.');
    }
    if (!hash) throw Error('생성 거래 해시를 찾지 못했어요.');
    const payload = new FormData();
    payload.set('hash', hash);
    payload.set('signature', await wallet.signAttachment(signer, chain, hash, cover));
    if (cover) payload.set('cover', cover);
    const result = await api<{ address: string }>('', { method: 'POST', body: payload });
    try { sessionStorage.removeItem(pendingKey); } catch { /* Storage unavailable */ }
    return redirect(`/surveys/${result.address}`);
  } catch (error) {
    return { error: userError(error), hash } satisfies ActionError;
  }
}

export async function answerAction(args: ActionFunctionArgs) {
  try {
    const form = await args.request.formData();
    const { survey, chain } = await loadSurvey(args);
    if (BigInt(survey.total) >= BigInt(survey.target)) throw Error('응답이 마감된 설문이에요.');
    const answers = survey.questions.map(({ options }, i) => {
      const option = form.get(`answer-${i}`);
      if (typeof option !== 'string' || !/^\d+$/.test(option) || Number(option) >= options.length || Number(option) > 255) throw Error(`질문 ${i + 1}의 응답을 선택해 주세요.`);
      return Number(option);
    });
    const wallet = await import('./wallet');
    const signer = await wallet.connectWallet(chain);
    await wallet.submitAnswer(signer, survey.address, answers);
    return redirect(`/surveys/${survey.address}/results`);
  } catch (error) {
    return { error: userError(error) } satisfies ActionError;
  }
}

function userError(error: unknown) {
  const { code, reason } = error as { code?: string; reason?: string } ?? {};
  if (code === 'ACTION_REJECTED') return '지갑에서 요청을 취소했어요.';
  if (code === 'INSUFFICIENT_FUNDS') return '지갑에 보상 풀과 거래 수수료를 낼 테스트 ETH가 부족해요.';
  if (reason === 'Already answered') return '이 지갑으로 이미 응답했어요.';
  if (reason === 'Survey is closed') return '응답이 마감된 설문이에요.';
  if (code) return '지갑 또는 네트워크에서 요청을 처리하지 못했어요. 거래 내역을 확인해 주세요.';
  return error instanceof Error ? error.message : '요청을 완료하지 못했어요.';
}
