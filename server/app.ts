import { createHash } from 'node:crypto';
import { verifyMessage } from 'ethers';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ADDR_RE, HASH_RE, PAGE_SIZE, MAX_FILE, attachmentMessage, imageFrom } from '../shared/surveys.js';
import type { SurveyList } from '../shared/surveys.js';
import { createChain, HttpError } from './chain.js';
import { createMetadata } from './metadata.js';

export function createApi(env: NodeJS.ProcessEnv) {
  const app = new Hono();
  const chain = createChain(env);
  const metadata = createMetadata(env);

  app.onError((error, c) => error instanceof HttpError
    ? c.json({ error: error.message }, error.status)
    : c.json({ error: '네트워크 또는 저장소에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.' }, 503));
  app.use('/api/surveys', async (c, next) => { c.header('Cache-Control', 'no-store'); await next(); });

  app.get('/api/surveys', async c => {
    const address = c.req.query('address')?.toLowerCase();
    if (address !== undefined && !ADDR_RE.test(address)) throw new HttpError(400, '설문 주소 형식이 올바르지 않아요.');
    if (!chain) {
      if (address) throw new HttpError(503, 'Factory가 연결되지 않았어요.');
      return c.json({ chain: null, items: [], page: 1, total: 0, metadata: 'unconfigured' } satisfies SurveyList);
    }
    if (c.req.query('config') === '1' && address === undefined) {
      const info = await chain.info();
      const ready = await metadata?.read(info.id, info.factory).catch(() => undefined);
      return c.json({ chain: info, metadata: ready ? 'connected' : metadata ? 'unavailable' : 'unconfigured' });
    }
    const [info, list] = await Promise.all([chain.info(), chain.addresses()]);
    if (address) {
      if (!list.includes(address)) throw new HttpError(404, '이 Factory에 등록된 설문이 아니에요.');
      const [survey, covers] = await Promise.all([chain.detail(address), metadata?.read(info.id, info.factory, [address]).catch(() => undefined)]);
      return c.json({ chain: info, survey: { ...survey, coverUrl: covers?.get(address) } });
    }
    const rawPage = c.req.query('page') ?? '1';
    const page = Math.min(Math.max(1, Math.ceil(list.length / PAGE_SIZE)), /^\d{1,10}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1);
    const addresses = list.reverse().slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const [summaries, covers] = await Promise.all([Promise.all(addresses.map(chain.summary)), metadata?.read(info.id, info.factory, addresses).catch(() => undefined)]);
    return c.json({ chain: info, page, total: list.length, items: summaries.map(survey => ({ ...survey, coverUrl: covers?.get(survey.address) })), metadata: covers ? 'connected' : metadata ? 'unavailable' : 'unconfigured' } satisfies SurveyList);
  });

  app.post('/api/surveys', bodyLimit({ maxSize: MAX_FILE + 64 * 1024, onError: c => c.json({ error: '이미지는 3MB 이하여야 해요.' }, 413) }), async c => {
    if (!chain || !metadata) throw new HttpError(503, 'Factory와 설문 저장소를 연결해 주세요.');
    if (!c.req.header('content-type')?.startsWith('multipart/form-data;')) throw new HttpError(400, '파일 양식으로 요청을 보내 주세요.');
    let form: FormData;
    let file: File | undefined;
    try { form = await c.req.formData(); file = imageFrom(form); }
    catch { throw new HttpError(400, 'JPG·PNG·WebP 이미지를 3MB 이하로 선택해 주세요.'); }
    const hash = String(form.get('hash') ?? '').toLowerCase();
    const signature = String(form.get('signature') ?? '');
    if (!HASH_RE.test(hash) || !/^0x[\da-f]{130}$/i.test(signature)) throw new HttpError(400, '유효한 생성 거래와 서명이 필요해요.');
    const bytes = file ? Buffer.from(await file.arrayBuffer()) : undefined;
    const extension = bytes ? imageExtension(bytes, file!.type) : undefined;
    const digest = bytes ? createHash('sha256').update(bytes).digest('hex') : 'none';
    const [info, { address, creator }] = await Promise.all([chain.info(), chain.verifiedCreation(hash)]);
    let signer = '';
    try { signer = verifyMessage(attachmentMessage(info, hash, digest), signature).toLowerCase(); } catch { /* Invalid signature */ }
    if (signer !== creator) throw new HttpError(403, '설문을 만든 지갑으로 저장을 승인해 주세요.');
    if (await metadata.exists(info.id, info.factory, address)) return c.json({ address });
    const [summary, questions] = await Promise.all([chain.summary(address), chain.questions(address)]);
    const target = Number(summary.target);
    if (!Number.isSafeInteger(target) || target < 1) throw new HttpError(400, '이 설문의 목표 인원은 저장할 수 있는 범위를 벗어났어요.');
    const coverPath = file ? `${info.id}/${info.factory}/${address}/${digest}.${extension}` : null;
    if (file && coverPath) await metadata.upload(coverPath, file);
    await metadata.insert({ chain_id: info.id, factory_address: info.factory, address, creation_tx_hash: hash, creator_address: creator, title: summary.title, description: summary.description, target_number: target, questions, cover_path: coverPath });
    return c.json({ address }, 201);
  });
  return app;
}

function imageExtension(bytes: Buffer, mime: string) {
  if (mime === 'image/png' && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  if (mime === 'image/jpeg' && bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg';
  if (mime === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  throw new HttpError(400, '파일이 JPG·PNG·WebP 이미지인지 확인해 주세요.');
}
