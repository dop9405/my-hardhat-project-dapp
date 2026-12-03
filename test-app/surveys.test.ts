import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { Contract, hexlify, parseEther, toUtf8Bytes } from 'ethers';
import { createApi } from '../server/app';
import { attachmentMessage, FACTORY_ABI, parseDraft, SURVEY_ABI } from '../shared/surveys';
import { migratedDatabase, png, startFixture } from './fixture';

test('survey form validates question options and participant cap', () => {
  const data = new FormData();
  Object.entries({ title: '테스트', description: '설명', target: '2', question: '주제?', options: '책\n운동' }).forEach(([key, value]) => data.set(key, value));
  assert.deepEqual(parseDraft(data).questions, [{ question: '주제?', options: ['책', '운동'] }]);
  data.set('options', '책\n책');
  assert.throws(() => parseDraft(data), /서로 다른/);
  data.set('target', '1001');
  assert.throws(() => parseDraft(data), /목표 인원/);
});

test('migration creates RLS-protected surveys and a constrained public cover bucket', async () => {
  const db = await migratedDatabase();
  try {
    assert.equal((await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid = 'public.surveys'::regclass`)).rows[0]?.relrowsecurity, true);
    assert.deepEqual((await db.query(`SELECT has_table_privilege('anon','public.surveys','INSERT') AS anon_write, has_table_privilege('service_role','public.surveys','INSERT') AS service_write`)).rows, [{ anon_write: false, service_write: true }]);
    assert.deepEqual((await db.query(`SELECT public, file_size_limit::int FROM storage.buckets WHERE id = 'survey-covers'`)).rows, [{ public: true, file_size_limit: 3145728 }]);
  } finally { await db.close(); }
});

test('real Hardhat RPC: verify creator, upload cover, persist, retry and aggregate votes', { timeout: 45_000 }, async () => {
  const fixture = await startFixture();
  try {
    const api = createApi(fixture.env);
    const path = '/api/surveys';
    const response = await api.request(path);
    assert.equal(response.status, 200);
    const { chain, metadata, total } = await response.json();
    assert.equal(chain.id, 31337);
    assert.equal(metadata, 'connected');
    assert.equal(total, 0);
    const factory = new Contract(chain.factory, FACTORY_ABI, fixture.signer);
    const draft = { title: '주말 모임', description: '기말 과제 테스트', targetNumber: 1, questions: [{ question: '보고 싶은 주제?', options: ['책', '운동'] }] };
    const tx = await factory.createSurvey(draft, { value: parseEther('0.001') });
    await tx.wait();
    const [address] = await factory.getSurveys();
    const sign = (address: string) => fixture.provider.send('eth_sign', [address, hexlify(toUtf8Bytes(attachmentMessage(chain, tx.hash, createHash('sha256').update(png).digest('hex'))))]);
    const creator = await fixture.signer.getAddress();
    const wallet2 = await fixture.provider.getSigner(1);
    const send = (signature: string) => {
      const form = new FormData();
      form.set('hash', tx.hash); form.set('signature', signature); form.set('cover', new File([new Uint8Array(png)], 'cover.png', { type: 'image/png' }));
      return api.request(path, { method: 'POST', body: form });
    };
    assert.equal((await send(await sign(wallet2.address))).status, 403);
    assert.equal(fixture.state.uploads, 0);
    const signature = await sign(creator);
    fixture.state.failInsert = true;
    assert.equal((await send(signature)).status, 502);
    fixture.state.failInsert = false;
    const created = await send(signature);
    assert.equal(created.status, 201, await created.clone().text());
    assert.equal((await send(signature)).status, 200);
    assert.equal(fixture.state.uploads, 1);
    assert.deepEqual((await fixture.database.query('SELECT title, questions FROM surveys')).rows, [{ title: draft.title, questions: draft.questions }]);
    const list = await (await api.request(path)).json();
    assert.equal(list.items[0].address, address.toLowerCase());
    assert.ok(list.items[0].coverUrl);
    const survey = new Contract(address, SURVEY_ABI, wallet2);
    await assert.rejects(survey.submitAnswer.staticCall([2]), /Invalid option index/);
    await (await survey.submitAnswer([1])).wait();
    const result = await (await api.request(`${path}?address=${address}`)).json();
    assert.deepEqual(result.survey.counts, [[0, 1]]);
    assert.equal(result.survey.total, 1);
    const unknown = await api.request(`${path}?address=${creator}`);
    assert.equal(unknown.status, 404);
  } finally { await fixture.close(); }
});
