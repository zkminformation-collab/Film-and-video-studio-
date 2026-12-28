import pg from 'pg';

let pool: pg.Pool | undefined;
export function sceneDb() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing.');
  return pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4, connectionTimeoutMillis: 5000, query_timeout: 10000 });
}

let setup: Promise<unknown> | undefined;
export async function initSceneDb() {
  const db = sceneDb();
  await (setup ??= (async () => {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(79340413)');
      await client.query(`
        CREATE SCHEMA IF NOT EXISTS studio_scene;
        CREATE TABLE IF NOT EXISTS studio_scene.media20 (
          id uuid PRIMARY KEY,owner text NOT NULL,name text NOT NULL,title text NOT NULL,mime text NOT NULL,
          bytes bigint NOT NULL, ready boolean NOT NULL DEFAULT false,expires timestamptz NOT NULL
        );
        CREATE INDEX IF NOT EXISTS media20_owner ON studio_scene.media20(owner,expires);
        CREATE INDEX IF NOT EXISTS media20_expiry ON studio_scene.media20(expires);
        CREATE TABLE IF NOT EXISTS studio_scene.backups (
          id uuid PRIMARY KEY, owner text NOT NULL, data jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS backups_by_owner ON studio_scene.backups(owner,created DESC);
        CREATE TABLE IF NOT EXISTS studio_scene.personal_voices (
          id uuid PRIMARY KEY, owner text NOT NULL, label text NOT NULL, kind text NOT NULL,
          wav bytea, external_id text, created_at timestamptz NOT NULL DEFAULT now(),
          CHECK ((kind='Recording' AND wav IS NOT NULL AND external_id IS NULL) OR
                 (kind='Clone' AND wav IS NULL AND external_id IS NOT NULL))
        );
        CREATE INDEX IF NOT EXISTS personal_voice_owner ON studio_scene.personal_voices(owner);
        CREATE TABLE IF NOT EXISTS studio_scene.projects (
          id uuid PRIMARY KEY, owner text NOT NULL, title text NOT NULL
        );
        CREATE TABLE IF NOT EXISTS studio_scene.scenes (
          id uuid PRIMARY KEY, project_id uuid NOT NULL UNIQUE REFERENCES studio_scene.projects,
          description text NOT NULL, dialogue text NOT NULL, image bytea NOT NULL, mime text NOT NULL,
          fingerprint text NOT NULL
        );
        ALTER TABLE studio_scene.scenes ADD COLUMN IF NOT EXISTS voice jsonb;
        ALTER TABLE studio_scene.scenes ADD COLUMN IF NOT EXISTS lip_sync jsonb;
        ALTER TABLE studio_scene.scenes ADD COLUMN IF NOT EXISTS effects jsonb;
        CREATE TABLE IF NOT EXISTS studio_scene.jobs (
          id uuid PRIMARY KEY, scene_id uuid NOT NULL REFERENCES studio_scene.scenes,
          generation integer NOT NULL, stage integer NOT NULL DEFAULT 0,
          state text NOT NULL DEFAULT 'Pending', attempts integer NOT NULL DEFAULT 0,
          pause_requested boolean NOT NULL DEFAULT false, prediction_id text,
          data jsonb NOT NULL DEFAULT '{}', lease uuid, lease_until timestamptz,
          available_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
          UNIQUE(scene_id,generation)
        );
        CREATE TABLE IF NOT EXISTS studio_scene.error_logs (
          id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, job_id uuid NOT NULL REFERENCES studio_scene.jobs,
          stage integer NOT NULL, message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS studio_scene.worker_status (id integer PRIMARY KEY, seen_at timestamptz NOT NULL);
        ALTER TABLE studio_scene.worker_status ADD COLUMN IF NOT EXISTS sync_ready boolean DEFAULT false;
        ALTER TABLE studio_scene.worker_status ADD COLUMN IF NOT EXISTS gpu_check jsonb;
        CREATE INDEX IF NOT EXISTS studio_scene_job_ready ON studio_scene.jobs(state,available_at);
        CREATE INDEX IF NOT EXISTS studio_scene_owner ON studio_scene.projects(owner);
      `);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  })().catch(error => { setup = undefined; throw error; }));
  return db;
}

export const sceneStages = ['Story', 'Image', 'Audio', 'Motion', 'Lip Sync', 'Render', 'Preview'] as const;
