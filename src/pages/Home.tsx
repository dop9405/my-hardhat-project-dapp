import { Link, useLoaderData } from 'react-router';
import { PAGE_SIZE } from '../../shared/surveys';
import type { SurveyList } from '../../shared/surveys';
import { formatReward } from '../units';

export function Home() {
  const { items, total, page, chain } = useLoaderData() as SurveyList;
  return <>
    <section className="hero"><div className="shell hero-grid"><div>
      <p className="pill"><span /> 블록체인 설문</p>
      <h1>질문을 올리고,<br />응답을 모아요.</h1>
      <p className="intro">설문을 만들고 지갑으로 참여해 보세요. 응답이 기록되면 누구나 결과를 확인할 수 있어요.</p>
      <div className="actions"><Link className="button" to="/surveys/new">설문 만들기</Link><a className="button secondary" href="#surveys">전체 설문 보기 ↓</a></div>
    </div><div className="hero-art" aria-hidden="true"><div className="ballot"><span className="ballot-line"/><div><i>✓</i><span /></div><div><i /><span /></div><div><i /><span /></div></div></div></div></section>
    <section id="surveys" className="shell catalog"><div className="section-heading"><div><h2>전체 설문</h2><p>설문을 골라 참여하거나 결과를 살펴보세요.</p></div>{chain && <span className="pill">{total.toLocaleString('ko-KR')}개</span>}</div>
      {!chain ? <div className="empty"><strong>아직 Factory에 연결되지 않았어요.</strong><p>배포된 설문 Factory가 연결되면 목록을 확인할 수 있어요.</p></div> : <>
        <p className="chain-label"><span /> {chain.name} · Factory <code title={chain.factory}>{chain.factory.slice(0, 8)}…{chain.factory.slice(-6)}</code>{chain.id === 11155111 && <a href={`https://sepolia.etherscan.io/address/${chain.factory}`}>주소 확인 ↗</a>}</p>
        {items.length === 0 ? <div className="empty"><strong>아직 등록된 설문이 없어요.</strong><p>첫 설문을 만들어 의견을 모아 보세요.</p></div> : <ul className="survey-list">{items.map(item => <li key={item.address}>
          {item.coverUrl && <img className="cover thumb" src={item.coverUrl} alt="" width="80" height="65" loading="lazy" decoding="async" />}
          <div className="survey-copy"><h3><Link to={`/surveys/${item.address}`}>{item.title}</Link></h3><p>{item.description}</p><small>목표 {Number(item.target).toLocaleString('ko-KR')}명 · 1인 보상 {formatReward(item.reward)} ETH</small></div>
          <Link className="button secondary" to={`/surveys/${item.address}/results`} aria-label={`${item.title} 결과 보기`}>결과 보기</Link>
        </li>)}</ul>}
        {total > PAGE_SIZE && <nav className="actions pagination" aria-label="목록 페이지">{page > 1 && <Link className="button secondary" to={`/?page=${page - 1}#surveys`}>이전 페이지</Link>}<span>{page} / {Math.ceil(total / PAGE_SIZE)}</span>{page * PAGE_SIZE < total && <Link className="button secondary" to={`/?page=${page + 1}#surveys`}>다음 페이지</Link>}</nav>}
      </>}
    </section>
  </>;
}
