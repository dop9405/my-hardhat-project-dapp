import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { setTimeout } from 'node:timers/promises';
import { PGlite } from '@electric-sql/pglite';
import { serve } from '@hono/node-server';
import { ContractFactory, JsonRpcProvider, parseEther } from 'ethers';
import { Hono } from 'hono';

export const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XtwAAAAASUVORK5CYII=', 'base64');

export async function migratedDatabase() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA storage; CREATE TABLE storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);`);
  await db.exec(await readFile(new URL('../supabase/migrations/20261203054320_survey.sql', import.meta.url), 'utf8'));
  return db;
}

export async function startFixture() {
  const reserve = createServer().listen(0, '127.0.0.1');
  await once(reserve, 'listening');
  const address = reserve.address();
  if (!address || typeof address === 'string') throw Error('No test port');
  const port = address.port;
  reserve.close();
  await once(reserve, 'close');
  const child = spawn(process.execPath, ['node_modules/hardhat/dist/src/cli.js', 'node', '--hostname', '127.0.0.1', '--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  const rpc = `http://127.0.0.1:${port}`;
  let db: PGlite | undefined;
  let supabase: ReturnType<typeof serve> | undefined;
  const provider = new JsonRpcProvider(rpc, undefined, { cacheTimeout: -1, pollingInterval: 150 });
  async function close() {
    provider.destroy();
    const exited = child.exitCode !== null ? undefined : once(child, 'exit');
    child.kill();
    await exited;
    if (supabase) await new Promise<void>((resolve, reject) => supabase!.close(error => error ? reject(error) : resolve()));
    await db?.close();
  }
  try {
    for (let attempt = 0; attempt < 70; attempt++) {
      const response = await fetch(rpc, { signal: AbortSignal.timeout(300) }).catch(() => null);
      if (response) break;
      if (child.exitCode !== null || attempt === 69) throw Error('Hardhat RPC did not start');
      await setTimeout(100);
    }
    const artifact = JSON.parse(await readFile('artifacts/contracts/SurveyFactory.sol/SurveyFactory.json', 'utf8'));
    const signer = await provider.getSigner();
    const factory = await new ContractFactory(artifact.abi, artifact.bytecode, signer).deploy(parseEther('0.001'), parseEther('0.0001'));
    await factory.waitForDeployment();
    const database = db = await migratedDatabase();
    const sb = new Hono();
    const objects = new Map<string, { bytes: Buffer; type: string }>();
    const state = { failInsert: false, uploads: 0 };
    sb.get('/rest/v1/surveys', async c => {
      const get = (key: string) => c.req.query(key)?.replace(/^eq\./, '');
      const filter = get('address');
      const { rows } = await database.query<{ address: string; cover_path: string | null }>(
        'SELECT address, cover_path FROM surveys WHERE chain_id = $1 AND factory_address = $2 AND ($3::text IS NULL OR address = $3)',
        [Number(get('chain_id')), get('factory_address'), filter?.startsWith('in.(') ? null : filter ?? null]);
      const list = filter?.startsWith('in.(') ? rows.filter(row => filter.slice(4, -1).split(',').includes(row.address)) : rows;
      return c.json(list.slice(0, Number(c.req.query('limit') ?? rows.length)));
    });
    sb.post('/rest/v1/surveys', async c => {
      if (state.failInsert) return c.json({ message: 'Intentional fixture failure' }, 500);
      const row = await c.req.json();
      await database.query(`INSERT INTO surveys(chain_id, factory_address, address, creation_tx_hash, creator_address, title, description, target_number, questions, cover_path)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (chain_id,creation_tx_hash) DO NOTHING`,
      [row.chain_id, row.factory_address, row.address, row.creation_tx_hash, row.creator_address, row.title, row.description, row.target_number, JSON.stringify(row.questions), row.cover_path]);
      return c.body(null, 201);
    });
    sb.post('/storage/v1/object/survey-covers/*', async c => {
      const key = c.req.path.split('/survey-covers/')[1];
      if (objects.has(key)) return c.json({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }, 409);
      const form = await c.req.formData();
      const file = [...form.values()].find(value => value instanceof File);
      if (!(file instanceof File)) return c.json({ message: 'Missing file' }, 400);
      objects.set(key, { bytes: Buffer.from(await file.arrayBuffer()), type: file.type });
      state.uploads++;
      return c.json({ Key: `survey-covers/${key}` });
    });
    sb.get('/storage/v1/object/info/survey-covers/*', c => objects.has(c.req.path.split('/survey-covers/')[1])
      ? c.json({ id: 'fixture-image' }) : c.json({ statusCode: '404', error: 'NoSuchKey', message: 'Missing image' }, 404));
    sb.get('/storage/v1/object/public/survey-covers/*', c => {
      const item = objects.get(c.req.path.split('/survey-covers/')[1]);
      return item ? new Response(new Uint8Array(item.bytes), { headers: { 'Content-Type': item.type } }) : c.notFound();
    });
    supabase = serve({ fetch: sb.fetch, port: 0, hostname: '127.0.0.1' });
    await once(supabase, 'listening');
    const bound = supabase.address();
    if (!bound || typeof bound === 'string') throw Error('No storage fixture port');
    const env = { CHAIN_ID: '31337', CHAIN_RPC_URL: rpc, SURVEY_FACTORY_ADDRESS: await factory.getAddress(), SUPABASE_URL: `http://127.0.0.1:${bound.port}`, SUPABASE_SERVICE_ROLE_KEY: 'local-test-storage-only' };
    return { signer, provider, factory, database, state, env, close };
  } catch (error) {
    await close();
    throw error;
  }
}
