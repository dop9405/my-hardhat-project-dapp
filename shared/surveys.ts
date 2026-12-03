export const FACTORY_ABI = [
  'event SurveyCreated(address indexed surveyAddress)',
  'function createSurvey((string title,string description,uint256 targetNumber,(string question,string[] options)[] questions) survey) payable',
  'function getSurveys() view returns (address[])',
  'function min_pool_amount() view returns (uint256)',
  'function min_reward_amount() view returns (uint256)',
];
export const SURVEY_ABI = [
  'function title() view returns (string)',
  'function description() view returns (string)',
  'function targetNumber() view returns (uint256)',
  'function rewardAmount() view returns (uint256)',
  'function getQuestions() view returns ((string question,string[] options)[])',
  'function getAnswers() view returns ((address respondent,uint8[] answers)[])',
  'function submitAnswer(uint8[] answers)',
];

export type Question = { question: string; options: string[] };
export type Draft = { title: string; description: string; targetNumber: number; questions: Question[] };
export type ChainInfo = { name: string; id: number; factory: string; minPool: string; minReward: string };
export type Summary = Omit<Draft, 'questions' | 'targetNumber'> & { address: string; target: string; reward: string; coverUrl?: string };
export type SurveyDetail = Summary & { questions: Question[]; total: number; counts: number[][] };
export type SurveyList = { chain: ChainInfo | null; items: Summary[]; total: number; page: number; metadata: 'connected' | 'unconfigured' | 'unavailable' };
export type SurveyResponse = { chain: ChainInfo; survey: SurveyDetail };
export const PAGE_SIZE = 12;
export const MAX_FILE = 3 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const HASH_RE = /^0x[\da-f]{64}$/i;
export const ADDR_RE = /^0x[\da-f]{40}$/i;

export function parseDraft(form: FormData): Draft {
  const text = (key: string) => String(form.get(key) ?? '').trim();
  const title = text('title'), description = text('description'), target = text('target');
  const prompts = form.getAll('question'), choices = form.getAll('options');
  if (!title || title.length > 100 || !description || description.length > 600) throw Error('제목은 100자, 설명은 600자 이내로 입력해 주세요.');
  if (!/^[1-9]\d{0,3}$/.test(target) || Number(target) > 1000) throw Error('목표 인원은 1~1,000명으로 입력해 주세요.');
  if (!prompts.length || prompts.length > 5 || prompts.length !== choices.length) throw Error('질문은 1~5개로 입력해 주세요.');
  const questions = prompts.map((value, i) => {
    const question = String(value).trim();
    const options = String(choices[i]).split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (!question || question.length > 120 || options.length < 2 || options.length > 8 || options.some(x => x.length > 80) || new Set(options).size !== options.length) {
      throw Error(`질문 ${i + 1}: 질문은 120자 이내, 서로 다른 선택지는 한 줄에 하나씩 2~8개 입력해 주세요.`);
    }
    return { question, options };
  });
  return { title, description, targetNumber: Number(target), questions };
}

export function attachmentMessage(chain: ChainInfo, hash: string, digest: string) {
  return ['Survey Plaza: save public survey metadata (no transaction)', `Chain: ${chain.id}`, `Factory: ${chain.factory.toLowerCase()}`, `Creation transaction: ${hash.toLowerCase()}`, `Image SHA-256: ${digest}`].join('\n');
}

export function imageFrom(form: FormData) {
  const file = form.get('cover');
  if (!(file instanceof File) || file.size === 0) return undefined;
  if (file.size > MAX_FILE || !IMAGE_TYPES.includes(file.type)) throw Error('JPG·PNG·WebP 이미지를 3MB 이하로 선택해 주세요.');
  return file;
}
