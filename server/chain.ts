import { Contract, FetchRequest, Interface, JsonRpcProvider } from 'ethers';
import { ADDR_RE, FACTORY_ABI, SURVEY_ABI } from '../shared/surveys.js';
import type { ChainInfo, Question, Summary, SurveyDetail } from '../shared/surveys.js';

const factoryInterface = new Interface(FACTORY_ABI);

export class HttpError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 413 | 502 | 503, message: string) { super(message); }
}

export function createChain(env: NodeJS.ProcessEnv) {
  const address = env.SURVEY_FACTORY_ADDRESS?.trim();
  const rpc = env.CHAIN_RPC_URL?.trim() || env.SEPOLIA_RPC_URL?.trim();
  const id = Number(env.CHAIN_ID || '11155111');
  if (!address || !rpc || !ADDR_RE.test(address) || ![11155111, 31337].includes(id)) return null;
  if (env.VERCEL && id !== 11155111) return null;
  const request = new FetchRequest(rpc);
  request.timeout = 12_000;
  const provider = new JsonRpcProvider(request, undefined, { cacheTimeout: -1 });
  const factory = new Contract(address.toLowerCase(), FACTORY_ABI, provider);
  const name = id === 11155111 ? 'Sepolia' : 'Hardhat 로컬';

  async function info(): Promise<ChainInfo> {
    const [network, code] = await Promise.all([provider.getNetwork(), provider.getCode(factory.target)]);
    if (network.chainId !== BigInt(id) || code === '0x') throw new HttpError(503, '설정된 네트워크에서 Factory를 확인하지 못했어요.');
    const [minPool, minReward] = await Promise.all([factory.min_pool_amount(), factory.min_reward_amount()]);
    return { name, id, factory: String(factory.target), minPool: String(minPool), minReward: String(minReward) };
  }

  async function addresses(): Promise<string[]> {
    return Array.from(await factory.getSurveys(), address => String(address).toLowerCase());
  }

  function surveyAt(address: string) { return new Contract(address, SURVEY_ABI, provider); }

  async function summary(address: string): Promise<Summary> {
    const survey = surveyAt(address);
    const [title, description, target, reward] = await Promise.all([survey.title(), survey.description(), survey.targetNumber(), survey.rewardAmount()]);
    return { address, title, description, target: String(target), reward: String(reward) };
  }

  async function questions(address: string): Promise<Question[]> {
    const items: Question[] = await surveyAt(address).getQuestions();
    return items.map(item => ({ question: item.question, options: [...item.options] }));
  }

  async function detail(address: string): Promise<SurveyDetail> {
    const [base, prompts, answers] = await Promise.all([summary(address), questions(address), surveyAt(address).getAnswers() as Promise<{ answers: bigint[] }[]>]);
    const counts = prompts.map(q => q.options.map(() => 0));
    for (const row of answers) row.answers.forEach((answer, i) => {
      const idx = Number(answer);
      if (counts[i]?.[idx] !== undefined) counts[i][idx]++;
    });
    return { ...base, questions: prompts, total: answers.length, counts };
  }

  async function verifiedCreation(hash: string) {
    const receipt = await provider.getTransactionReceipt(hash);
    if (!receipt || receipt.status !== 1 || receipt.to?.toLowerCase() !== String(factory.target)) {
      throw new HttpError(400, '이 Factory에서 성공한 생성 거래를 찾지 못했어요. 거래가 확정된 뒤 다시 시도해 주세요.');
    }
    const event = receipt.logs.flatMap(log => {
      if (log.address.toLowerCase() !== factory.target) return [];
      const parsed = factoryInterface.parseLog(log);
      return parsed?.name === 'SurveyCreated' ? [String(parsed.args.surveyAddress).toLowerCase()] : [];
    });
    if (event.length !== 1 || !ADDR_RE.test(event[0])) throw new HttpError(400, '설문 생성 기록이 없는 거래예요.');
    return { address: event[0], creator: receipt.from.toLowerCase() };
  }

  return { info, addresses, summary, questions, detail, verifiedCreation };
}
