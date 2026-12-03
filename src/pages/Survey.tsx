import { Form, Link, useActionData, useLoaderData, useNavigation } from 'react-router';
import type { SurveyResponse } from '../../shared/surveys';
import type { ActionError } from '../actions';
import { formatReward } from '../units';

function Heading({ result = false }: { result?: boolean }) {
  const { chain, survey } = useLoaderData() as SurveyResponse;
  const num = new Intl.NumberFormat('ko-KR');
  return <><Link className="back" to="/">← 전체 설문</Link>
    <p className="chain-label"><span /> {chain.name}</p>
    <h1>{result ? `${survey.title} 결과` : survey.title || '제목 없는 설문'}</h1>
    <p className="muted description">{survey.description}</p>
    {survey.coverUrl && !result && <img className="cover detail-cover" src={survey.coverUrl} alt="" width="768" height="288" decoding="async" />}
    <p className="metrics"><span><strong>{num.format(survey.total)}</strong> / {num.format(BigInt(survey.target))}명 응답</span><span>1인 보상 <strong>{formatReward(survey.reward)} ETH</strong></span></p>
  </>;
}

export function Survey() {
  const { survey } = useLoaderData() as SurveyResponse;
  const action = useActionData() as ActionError | undefined;
  const busy = useNavigation().state !== 'idle';
  const closed = BigInt(survey.total) >= BigInt(survey.target);
  return <section className="shell page"><Heading />
    <div className="actions"><Link className="button secondary" to="results">결과 보기</Link></div>
    <p className="notice">{closed ? '목표 인원에 도달해 응답이 마감됐어요.' : '한 지갑으로 한 번 참여할 수 있어요. 선택한 응답과 지갑 주소는 공개돼요.'}</p>
    {!closed && survey.questions.length > 0 && <Form className="editor" method="post">
      {survey.questions.map(({ question, options }, qi) => <fieldset className="panel" key={qi}><legend>{qi + 1}. {question}</legend>
        {options.map((option, oi) => <label className="choice" key={oi}><input type="radio" name={`answer-${qi}`} value={oi} required disabled={busy} />{option}</label>)}
      </fieldset>)}
      {action?.error && <p className="notice error" role="alert">{action.error}</p>}
      <div className="actions"><button className="button" disabled={busy}>{busy ? '지갑 및 거래 확인 중…' : '지갑으로 응답 제출'}</button></div>
    </Form>}
  </section>;
}

export function Results() {
  const { survey } = useLoaderData() as SurveyResponse;
  return <section className="shell page"><Heading result />
    <div className="actions"><Link className="button secondary" to={`/surveys/${survey.address}`}>설문으로 돌아가기</Link></div>
    {survey.total === 0 && <p className="notice">아직 응답이 없어요. 첫 응답이 기록되면 집계가 표시돼요.</p>}
    <div className="editor">{survey.questions.map(({ question, options }, qi) => <section className="panel" key={qi}><h2>{qi + 1}. {question}</h2>
      {options.map((option, oi) => {
        const count = survey.counts[qi][oi];
        const percent = survey.total ? Math.round(count * 100 / survey.total) : 0;
        return <div className="result" key={oi}><p><strong>{option}</strong><span>{count.toLocaleString('ko-KR')}표 ({percent}%)</span></p><div className="bar" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div></div>;
      })}
    </section>)}</div>
  </section>;
}
