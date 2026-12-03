import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const project = process.env.SUPABASE_PROJECT_REF;
if (!project || !/^[a-z0-9]{20}$/.test(project)) throw Error('Set SUPABASE_PROJECT_REF before generating project types.');
const result = spawnSync('supabase', ['gen', 'types', 'typescript', '--project-id', project, '--schema', 'public'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
if (result.error) throw result.error;
if (result.status !== 0 || !result.stdout.includes('export type Database')) throw Error('Supabase types were not generated. Existing types were kept.');
writeFileSync(new URL('../db/supabase.types.ts', import.meta.url), result.stdout);
