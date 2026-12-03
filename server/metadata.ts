import { createClient } from '@supabase/supabase-js';
import type { Database } from '../db/supabase.types.js';
import { HttpError } from './chain.js';

export const COVER_BUCKET = 'survey-covers';
type Insert = Database['public']['Tables']['surveys']['Insert'];

export function createMetadata(env: NodeJS.ProcessEnv) {
  const url = env.SUPABASE_URL?.trim();
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key || !/^https?:$/.test(URL.parse(url)?.protocol ?? '')) return null;
  const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const bucket = client.storage.from(COVER_BUCKET);

  async function read(chain: number, factory: string, addresses?: string[]) {
    let query = client.from('surveys').select('address,cover_path').eq('chain_id', chain).eq('factory_address', factory);
    if (addresses?.length) query = query.in('address', addresses);
    const { data, error } = await query.limit(addresses?.length || 1);
    if (error) throw new HttpError(503, '설문 저장소를 확인하지 못했어요.');
    return new Map(data.flatMap(row => row.cover_path ? [[row.address, bucket.getPublicUrl(row.cover_path).data.publicUrl] as const] : []));
  }

  async function exists(chain: number, factory: string, address: string) {
    const { data, error } = await client.from('surveys').select('address').eq('chain_id', chain).eq('factory_address', factory).eq('address', address).maybeSingle();
    if (error) throw new HttpError(503, '설문 저장 상태를 확인하지 못했어요.');
    return Boolean(data);
  }

  async function upload(path: string, file: File) {
    const { error } = await bucket.upload(path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' });
    if (error) {
      const previous = await bucket.exists(path).catch(() => undefined);
      if (!previous?.data) throw new HttpError(502, '표지 이미지를 올리지 못했어요. 생성 거래의 저장만 다시 시도해 주세요.');
    }
  }

  async function insert(row: Insert) {
    const { error } = await client.from('surveys').upsert(row, { onConflict: 'chain_id,creation_tx_hash', ignoreDuplicates: true });
    if (error) throw new HttpError(502, '설문을 저장하지 못했어요. 생성 거래의 저장만 다시 시도해 주세요.');
  }

  return { read, upload, insert, exists };
}
