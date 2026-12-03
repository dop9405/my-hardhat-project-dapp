import { createBrowserRouter, Link, Outlet, useLocation } from 'react-router';
import { useEffect } from 'react';
import { Home } from './pages/Home';
import { NewSurvey } from './pages/NewSurvey';
import { Results, Survey } from './pages/Survey';
import { answerAction, createSurveyAction, loadConfig, loadList, loadSurvey } from './actions';

function Layout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash === '#surveys') document.getElementById('surveys')?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return <><a className="skip" href="#content">본문으로 건너뛰기</a><header className="top"><nav className="shell nav" aria-label="주 메뉴">
    <Link to="/" className="brand"><img src="/mark.svg" alt="" width="36" height="36" />설문광장</Link>
    <Link to="/#surveys" className="nav-list">전체 설문</Link><Link className="button" to="/surveys/new">설문 만들기</Link>
  </nav></header><main id="content"><Outlet /></main><footer className="shell footer"><strong>설문광장</strong><span>기말 과제 · 블록체인 설문</span></footer></>;
}

function Loading() { return <p className="shell notice" role="status">설문을 불러오는 중이에요…</p>; }
function Unavailable() { return <section className="shell page"><h1>설문을 열 수 없어요.</h1><p>주소 또는 네트워크 상태를 확인한 뒤 다시 시도해 주세요.</p><Link to="/">전체 설문으로</Link></section>; }
const routes = [{ path: '/', Component: Layout, HydrateFallback: Loading, children: [
  { index: true, Component: Home, loader: loadList, ErrorBoundary: Unavailable },
  { path: 'surveys/new', Component: NewSurvey, action: createSurveyAction, loader: loadConfig, ErrorBoundary: Unavailable },
  { path: 'surveys/:address', Component: Survey, loader: loadSurvey, action: answerAction, ErrorBoundary: Unavailable },
  { path: 'surveys/:address/results', Component: Results, loader: loadSurvey, ErrorBoundary: Unavailable },
  { path: '*', Component: Unavailable },
] }];
export const router = createBrowserRouter(routes);
