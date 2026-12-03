import { useState } from 'react';
import { Form, Link, useActionData, useLoaderData, useNavigation } from 'react-router';
import { IMAGE_TYPES } from '../../shared/surveys';
import type { SurveyList } from '../../shared/surveys';
import { pendingKey } from '../actions';
import type { ActionError } from '../actions';
import { formatReward } from '../units';

export function NewSurvey() {
  const { chain, metadata } = useLoaderData() as Pick<SurveyList, 'chain' | 'metadata'>;
  const action = useActionData() as ActionError | undefined;
  const [questions, setQuestions] = useState([1]);
  const [initialHash, setInitialHash] = useState(() => { try { return sessionStorage.getItem(pendingKey) ?? ''; } catch { return ''; } });
  const [dismissedHash, setDismissedHash] = useState<string>();
  const busy = useNavigation().state !== 'idle';
  const pendingHash = action?.hash && action.hash !== dismissedHash ? action.hash : initialHash;
  const ready = chain && metadata === 'connected';
  return <section className="shell page">
    <Link className="back" to="/">← 전체 설문</Link><h1>설문 만들기</h1>
    <p className="muted">내용을 입력한 뒤 지갑에서 설문 생성 거래와 저장 서명을 승인해 주세요.</p>
    <p className="notice">설문과 응답은 지갑 주소와 함께 공개돼요. 개인정보나 비밀을 적지 마세요.</p>
    {!chain ? <p className="notice">Factory를 연결하면 설문을 만들 수 있어요.</p> : metadata !== 'connected' ? <p className="notice">설문 저장소가 아직 연결되지 않았어요.</p> : <p className="chain-label"><span /> {chain.name}에서 만들어요.</p>}
    <Form method="post" encType="multipart/form-data" className="editor" autoComplete="off">
      <div className="panel"><h2>기본 정보</h2>
        <label>제목 *<input name="title" required maxLength={100} placeholder="예시: 어떤 주제로 모임을 열까요?" /></label>
        <label>설명 *<textarea name="description" required maxLength={600} rows={3} /></label>
        <div className="field-grid"><label>목표 인원 *<input name="target" type="number" min={1} max={1000} step={1} required /></label>
          <label>보상 풀 (ETH) *<input name="pool" inputMode="decimal" required placeholder="예시: 0.01" /></label></div>
        {chain && <p className="muted">최소 보상 풀 {formatReward(chain.minPool)} ETH · 1인당 최소 {formatReward(chain.minReward)} ETH</p>}
        <label>표지 이미지 (선택)<input name="cover" type="file" accept={IMAGE_TYPES.join(',')} /><small>공개 이미지 · JPG, PNG, WebP · 최대 3MB</small></label>
      </div>
      <div className="panel"><h2>질문과 선택지</h2>
        {questions.map((id, i) => <fieldset key={id} className="question"><legend>질문 {i + 1}</legend>
          <label>질문 *<input name="question" required maxLength={120} /></label>
          <label>선택지 *<textarea name="options" required rows={3} maxLength={650} placeholder="한 줄에 하나씩 입력해 주세요." /><small>서로 다른 선택지 2~8개, 각 80자 이내</small></label>
          {questions.length > 1 && <button type="button" className="button secondary" onClick={() => setQuestions(all => all.filter(value => value !== id))}>질문 {i + 1} 삭제</button>}
        </fieldset>)}
        <button className="button secondary" type="button" disabled={questions.length === 5 || busy} onClick={() => setQuestions(all => [...all, Math.max(...all) + 1])}>+ 질문 추가</button>
      </div>
      {action?.error && !pendingHash && !dismissedHash && <p className="notice error" role="alert">{action.error}</p>}
      <div className="actions"><button className="button" name="intent" value="create" disabled={!ready || busy || !!pendingHash}>{busy ? '지갑 및 거래 확인 중…' : '지갑으로 설문 만들기'}</button></div>
    </Form>
    <details className="recovery" open={pendingHash ? true : undefined}><summary>이미 생성한 거래의 저장만 다시 시도하기</summary>
      <p>생성 거래가 성공했는데 저장에 실패했다면 같은 지갑으로 이어서 저장할 수 있어요. 새 거래는 보내지 않아요.</p>
      <Form method="post" encType="multipart/form-data" className="editor" autoComplete="off">
        <label>생성 거래 해시 *<input name="hash" key={pendingHash} defaultValue={pendingHash} required pattern="0x[a-fA-F0-9]{64}" maxLength={66} spellCheck={false} /></label>
        <label>표지 이미지 (선택)<input name="cover" type="file" accept={IMAGE_TYPES.join(',')} /></label>
        {action?.error && pendingHash && <p className="notice error" role="alert">{action.error}</p>}
        <div className="actions"><button className="button secondary" name="intent" value="recover" disabled={!ready || busy}>저장 다시 시도</button>{pendingHash && <button type="button" className="button secondary" disabled={busy} onClick={() => {
          try { sessionStorage.removeItem(pendingKey); } catch { /* Storage unavailable */ }
          setDismissedHash(pendingHash); setInitialHash('');
        }}>이 거래 접고 새로 작성</button>}</div>
      </Form>
    </details>
  </section>;
}
