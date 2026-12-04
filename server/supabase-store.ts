import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import supabaseFileConfig from '../supabase-config.json';
import {
  DEDICATED_SUPABASE_TABLES,
  dbRowToRecord,
  recordToDbRow,
  resolveSupabasePublicConfig,
  type SupabasePublicConfig,
} from '../src/utils/supabaseConfig.ts';

export type SupabaseConnectionStatus = {
  projectName: string;
  projectId: string;
  url: string;
  restUrl: string;
  hasPublishableKey: boolean;
  hasSecretKey: boolean;
  reachable: boolean;
  schemaReady: boolean;
  activeBackend: 'supabase' | 'postgres';
  statusCode?: number;
  message: string;
  checkedAt: string;
};

let cachedAdminClient: SupabaseClient | null = null;
let cachedPublicClient: SupabaseClient | null = null;
let cachedSchemaProbe: { checkedAt: number; reachable: boolean; schemaReady: boolean } | null = null;

export function getSupabasePublicConfigServer(): SupabasePublicConfig {
  return resolveSupabasePublicConfig({
    envUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
    envProjectId: process.env.SUPABASE_PROJECT_ID || process.env.VITE_SUPABASE_PROJECT_ID,
    envPublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    fileConfig: supabaseFileConfig,
  });
}

export function getSupabaseSecretKey(): string {
  return String(
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  ).trim();
}

export function hasSupabaseSecretKey(): boolean {
  return Boolean(getSupabaseSecretKey());
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getSupabasePublicConfigServer();
  const secretKey = getSupabaseSecretKey();
  if (!cfg.url || !secretKey) return null;
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(cfg.url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedAdminClient;
}

export function getSupabasePublicClientServer(): SupabaseClient | null {
  const cfg = getSupabasePublicConfigServer();
  if (!cfg.url || !cfg.publishableKey) return null;
  if (!cachedPublicClient) {
    cachedPublicClient = createClient(cfg.url, cfg.publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedPublicClient;
}

export async function probeSupabaseSchema(forceRefresh = false): Promise<{
  reachable: boolean;
  schemaReady: boolean;
  statusCode?: number;
  message: string;
}> {
  const now = Date.now();
  if (!forceRefresh && cachedSchemaProbe && now - cachedSchemaProbe.checkedAt < 60_000) {
    return {
      reachable: cachedSchemaProbe.reachable,
      schemaReady: cachedSchemaProbe.schemaReady,
      message: cachedSchemaProbe.schemaReady
        ? 'Connected to Supabase with marketplace schema ready.'
        : 'Supabase is reachable, waiting for marketplace tables (supabase/schema.sql).',
    };
  }

  const cfg = getSupabasePublicConfigServer();
  const secretKey = getSupabaseSecretKey();
  const activeKey = secretKey || cfg.publishableKey;
  if (!cfg.url || !activeKey) {
    return {
      reachable: false,
      schemaReady: false,
      message: 'Supabase URL or API key is not configured.',
    };
  }

  try {
    const res = await fetch(`${cfg.restUrl}/products?select=id&limit=1`, {
      method: 'GET',
      headers: {
        apikey: activeKey,
        Authorization: `Bearer ${activeKey}`,
      },
    });
    const text = await res.text();
    let parsed: { code?: string; message?: string } = {};
    try {
      parsed = text ? (JSON.parse(text) as { code?: string; message?: string }) : {};
    } catch {
      parsed = {};
    }

    if (res.ok) {
      cachedSchemaProbe = { checkedAt: now, reachable: true, schemaReady: true };
      return {
        reachable: true,
        schemaReady: true,
        statusCode: res.status,
        message: secretKey
          ? 'Connected to Supabase with secret key and verified schema.'
          : 'Connected to Supabase public endpoint (add SUPABASE_SECRET_KEY in environment secrets for full server writes).',
      };
    }

    if (res.status === 404 || parsed.code === 'PGRST205') {
      cachedSchemaProbe = { checkedAt: now, reachable: true, schemaReady: false };
      return {
        reachable: true,
        schemaReady: false,
        statusCode: res.status,
        message:
          'Supabase project is reachable, but the marketplace tables are not created yet. Run supabase/schema.sql in your Supabase SQL Editor.',
      };
    }

    cachedSchemaProbe = { checkedAt: now, reachable: true, schemaReady: false };
    return {
      reachable: true,
      schemaReady: false,
      statusCode: res.status,
      message: parsed.message || `Supabase returned HTTP ${res.status}.`,
    };
  } catch (err) {
    cachedSchemaProbe = { checkedAt: now, reachable: false, schemaReady: false };
    return {
      reachable: false,
      schemaReady: false,
      message: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}

export async function isSupabasePrimaryReady(): Promise<boolean> {
  if (!hasSupabaseSecretKey()) return false;
  const probe = await probeSupabaseSchema(false);
  return probe.reachable && probe.schemaReady;
}

export async function getSupabaseConnectionStatus(
  forceRefresh = false
): Promise<SupabaseConnectionStatus> {
  const cfg = getSupabasePublicConfigServer();
  const secretConfigured = hasSupabaseSecretKey();
  const probe = await probeSupabaseSchema(forceRefresh);
  const activeBackend: 'supabase' | 'postgres' =
    secretConfigured && probe.reachable && probe.schemaReady ? 'supabase' : 'postgres';

  return {
    projectName: cfg.projectName,
    projectId: cfg.projectId,
    url: cfg.url,
    restUrl: cfg.restUrl,
    hasPublishableKey: Boolean(cfg.publishableKey),
    hasSecretKey: secretConfigured,
    reachable: probe.reachable,
    schemaReady: probe.schemaReady,
    activeBackend,
    ...(probe.statusCode ? { statusCode: probe.statusCode } : {}),
    message: probe.message,
    checkedAt: new Date().toISOString(),
  };
}

export async function supabaseGetRecords<T extends Record<string, unknown>>(
  tableName: string,
  ids: string[]
): Promise<Array<(T & { id: string }) | undefined>> {
  const client = getSupabaseAdminClient();
  if (!client || !ids.length) return ids.map(() => undefined);
  const stringIds = ids.map((id) => String(id));

  if (DEDICATED_SUPABASE_TABLES.has(tableName)) {
    const { data, error } = await client
      .from(tableName)
      .select('*')
      .in('id', stringIds);
    if (error) throw new Error(error.message);
    const byId = new Map(
      (data || []).map((row) => [String((row as Record<string, unknown>).id), dbRowToRecord(tableName, row as Record<string, unknown>)])
    );
    return stringIds.map((id) => byId.get(id) as (T & { id: string }) | undefined);
  }

  const compositeIds = stringIds.map((id) => `${tableName}::${id}`);
  const { data, error } = await client
    .from('marketplace_records')
    .select('*')
    .in('id', compositeIds);
  if (error) throw new Error(error.message);
  const byId = new Map(
    (data || []).map((row) => [
      String((row as Record<string, unknown>).record_id),
      dbRowToRecord(tableName, row as Record<string, unknown>),
    ])
  );
  return stringIds.map((id) => byId.get(id) as (T & { id: string }) | undefined);
}

export async function supabaseListRecords<T extends Record<string, unknown>>(
  tableName: string,
  opts?: { limit?: number; nextToken?: string }
): Promise<{ items: Array<T & { id: string }>; nextToken?: string }> {
  const client = getSupabaseAdminClient();
  if (!client) throw new Error('Supabase admin client is not configured.');
  const limit = Math.max(1, Number(opts?.limit || 100));
  const offset = Math.max(0, Number(opts?.nextToken || 0));
  const rangeEnd = offset + limit;

  if (DEDICATED_SUPABASE_TABLES.has(tableName)) {
    const orderCol = tableName === 'wallet_accounts' ? 'updated_at' : 'created_at';
    const { data, error } = await client
      .from(tableName)
      .select('*')
      .order(orderCol, { ascending: true })
      .order('id', { ascending: true })
      .range(offset, rangeEnd);
    if (error) throw new Error(error.message);
    const rows = (data || []) as Array<Record<string, unknown>>;
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const items = sliced.map((r) => dbRowToRecord(tableName, r) as T & { id: string });
    const nextToken = hasMore ? String(offset + limit) : undefined;
    return { items, ...(nextToken ? { nextToken } : {}) };
  }

  const { data, error } = await client
    .from('marketplace_records')
    .select('*')
    .eq('table_name', tableName)
    .order('created_at', { ascending: true })
    .order('record_id', { ascending: true })
    .range(offset, rangeEnd);
  if (error) throw new Error(error.message);
  const rows = (data || []) as Array<Record<string, unknown>>;
  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  const items = sliced.map((r) => dbRowToRecord(tableName, r) as T & { id: string });
  const nextToken = hasMore ? String(offset + limit) : undefined;
  return { items, ...(nextToken ? { nextToken } : {}) };
}

export async function supabaseInsertRecords(
  tableName: string,
  records: Array<Record<string, unknown>>,
  strictConflictThrow = false
): Promise<boolean[]> {
  const client = getSupabaseAdminClient();
  if (!client) throw new Error('Supabase admin client is not configured.');
  const targetTable = DEDICATED_SUPABASE_TABLES.has(tableName) ? tableName : 'marketplace_records';
  const results: boolean[] = [];

  for (const rawRec of records) {
    const id = String(rawRec.id || '');
    if (!id) {
      if (strictConflictThrow) throw new Error(`Transaction conflict adding ${tableName}: missing id`);
      results.push(false);
      continue;
    }
    const row = recordToDbRow(tableName, { ...rawRec, id });
    const { data, error } = await client
      .from(targetTable)
      .upsert(row, { onConflict: 'id', ignoreDuplicates: true })
      .select('id');
    if (error) throw new Error(error.message);
    const inserted = Array.isArray(data) && data.length > 0;
    if (strictConflictThrow && !inserted) {
      throw new Error(`Transaction conflict adding ${tableName}:${id}`);
    }
    results.push(inserted);
  }

  return results;
}

export async function supabaseUpsertRecord(
  tableName: string,
  record: Record<string, unknown>
): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client) throw new Error('Supabase admin client is not configured.');
  const targetTable = DEDICATED_SUPABASE_TABLES.has(tableName) ? tableName : 'marketplace_records';
  const row = recordToDbRow(tableName, record);
  const { error } = await client.from(targetTable).upsert(row, { onConflict: 'id' });
  if (error) throw new Error(error.message);
  return true;
}

export async function supabaseDeleteRecords(
  tableName: string,
  ids: string[]
): Promise<boolean[]> {
  const client = getSupabaseAdminClient();
  if (!client) throw new Error('Supabase admin client is not configured.');
  const targetTable = DEDICATED_SUPABASE_TABLES.has(tableName) ? tableName : 'marketplace_records';
  const results: boolean[] = [];
  for (const rawId of ids) {
    const lookupId = DEDICATED_SUPABASE_TABLES.has(tableName)
      ? String(rawId)
      : `${tableName}::${String(rawId)}`;
    const { data, error } = await client
      .from(targetTable)
      .delete()
      .eq('id', lookupId)
      .select('id');
    if (error) throw new Error(error.message);
    results.push(Array.isArray(data) && data.length > 0);
  }
  return results;
}

export async function supabaseWriteMediaAsset(
  relPath: string,
  contentType: string,
  dataBase64: string,
  sizeBytes: number
): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client) return false;
  const { error } = await client.from('media_assets').upsert(
    {
      path: relPath,
      content_type: contentType,
      data_base64: dataBase64,
      size_bytes: sizeBytes,
      created_at: new Date().toISOString(),
    },
    { onConflict: 'path' }
  );
  if (error) throw new Error(error.message);
  return true;
}

export async function supabaseReadMediaAsset(
  relPath: string
): Promise<{ contentType: string; dataBase64: string } | undefined> {
  const client = getSupabaseAdminClient();
  if (!client) return undefined;
  const { data, error } = await client
    .from('media_assets')
    .select('content_type, data_base64')
    .eq('path', relPath)
    .maybeSingle();
  if (error || !data) return undefined;
  return {
    contentType: String(data.content_type || 'application/octet-stream'),
    dataBase64: String(data.data_base64 || ''),
  };
}

export type VerifiedSupabaseUser = {
  supabaseUserId: string;
  email: string;
  emailConfirmed: boolean;
  fullName: string;
  phone: string;
  address: string;
};

export async function verifySupabaseUserToken(
  accessToken: string
): Promise<VerifiedSupabaseUser | null> {
  const token = String(accessToken || '').trim();
  if (token.length < 16 || token.length > 8192) return null;

  const cfg = getSupabasePublicConfigServer();
  const apiKey = cfg.publishableKey || getSupabaseSecretKey();
  if (!cfg.url || !apiKey) return null;

  try {
    const res = await fetch(`${cfg.url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return null;

    const payload = (await res.json()) as {
      id?: unknown;
      email?: unknown;
      email_confirmed_at?: unknown;
      confirmed_at?: unknown;
      phone?: unknown;
      user_metadata?: Record<string, unknown> | null;
    };

    const supabaseUserId = String(payload?.id || '').trim();
    const email = String(payload?.email || '').trim().toLowerCase();
    if (!supabaseUserId || !email || !email.includes('@')) return null;

    const meta = (payload.user_metadata && typeof payload.user_metadata === 'object'
      ? payload.user_metadata
      : {}) as Record<string, unknown>;

    const fullName = String(meta.full_name || meta.name || email.split('@')[0] || 'Customer')
      .trim()
      .slice(0, 100);
    const phone = String(meta.phone || payload.phone || '').trim().slice(0, 30);
    const address = String(meta.address || '').trim().slice(0, 300);
    const emailConfirmed = Boolean(payload.email_confirmed_at || payload.confirmed_at);

    return {
      supabaseUserId,
      email,
      emailConfirmed,
      fullName: fullName || 'Customer',
      phone,
      address,
    };
  } catch {
    return null;
  }
}

export async function syncSupabaseUserPassword(input: {
  supabaseUserId?: string;
  email?: string;
  newPassword: string;
}): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client || !input.newPassword) return false;
  let targetId = String(input.supabaseUserId || '').trim();
  const targetEmail = String(input.email || '').trim().toLowerCase();
  try {
    if (!targetId && targetEmail) {
      let page = 1;
      while (page <= 10) {
        const { data, error } = await client.auth.admin.listUsers({ page, perPage: 200 });
        if (error || !data?.users?.length) break;
        const found = data.users.find(
          (u) => String(u.email || '').trim().toLowerCase() === targetEmail
        );
        if (found?.id) {
          targetId = found.id;
          break;
        }
        if (data.users.length < 200) break;
        page += 1;
      }
    }
    if (!targetId) return false;
    const { error } = await client.auth.admin.updateUserById(targetId, {
      password: input.newPassword,
    });
    return !error;
  } catch {
    return false;
  }
}

export type SupabaseRestResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      schemaMissing: boolean;
      unauthorized: boolean;
      statusCode: number;
      error: string;
    };

export async function refreshSupabaseAccessToken(
  refreshToken: string
): Promise<{ accessToken: string; refreshToken: string; expiresIn: number } | null> {
  const token = String(refreshToken || '').trim();
  if (token.length < 8 || token.length > 4096) return null;
  const cfg = getSupabasePublicConfigServer();
  const apiKey = cfg.publishableKey || getSupabaseSecretKey();
  if (!cfg.url || !apiKey) return null;
  try {
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: token }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    const nextAccess = String(data?.access_token || '').trim();
    if (!nextAccess) return null;
    return {
      accessToken: nextAccess,
      refreshToken: String(data?.refresh_token || token).trim(),
      expiresIn: Number(data?.expires_in || 3600) || 3600,
    };
  } catch {
    return null;
  }
}

function resolveSupabaseRestAuth(sbAccessToken?: string): {
  restUrl: string;
  apiKey: string;
  bearer: string;
} | null {
  const cfg = getSupabasePublicConfigServer();
  const secretKey = getSupabaseSecretKey();
  const userToken = String(sbAccessToken || '').trim();
  const apiKey = cfg.publishableKey || secretKey;
  if (!cfg.restUrl || !apiKey) return null;
  const bearer = userToken || secretKey || cfg.publishableKey;
  if (!bearer) return null;
  return { restUrl: cfg.restUrl, apiKey, bearer };
}

async function parseSupabaseErrorResponse(res: Response): Promise<{
  code?: string;
  message: string;
  schemaMissing: boolean;
  unauthorized: boolean;
}> {
  const raw = await res.text();
  let parsed: { code?: string; message?: string; details?: string; hint?: string } = {};
  try {
    parsed = raw ? (JSON.parse(raw) as typeof parsed) : {};
  } catch {
    parsed = {};
  }
  const code = String(parsed.code || '');
  const message = String(parsed.message || parsed.details || raw || `Supabase HTTP ${res.status}`);
  const schemaMissing =
    res.status === 404 ||
    code === 'PGRST205' ||
    code === '42P01' ||
    /could not find the table|relation .* does not exist/i.test(message);
  const unauthorized = res.status === 401 || /jwt expired|invalid jwt|auth/i.test(message);
  return { code, message, schemaMissing, unauthorized };
}

export async function sbListProperties(
  sbAccessToken?: string
): Promise<SupabaseRestResult<Array<Record<string, unknown>>>> {
  const auth = resolveSupabaseRestAuth(sbAccessToken);
  if (!auth) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: 'Supabase REST endpoint is not configured.',
    };
  }
  try {
    const res = await fetch(
      `${auth.restUrl}/properties?select=*&order=created_at.desc&limit=200`,
      {
        method: 'GET',
        headers: {
          apikey: auth.apiKey,
          Authorization: `Bearer ${auth.bearer}`,
        },
      }
    );
    if (!res.ok) {
      const err = await parseSupabaseErrorResponse(res);
      return {
        ok: false,
        schemaMissing: err.schemaMissing,
        unauthorized: err.unauthorized,
        statusCode: res.status,
        error: err.message,
      };
    }
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    return { ok: true, data: Array.isArray(rows) ? rows : [] };
  } catch (err) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}

export async function sbGetPropertyById(
  propertyId: string,
  sbAccessToken?: string
): Promise<SupabaseRestResult<Record<string, unknown> | null>> {
  const auth = resolveSupabaseRestAuth(sbAccessToken);
  if (!auth) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: 'Supabase REST endpoint is not configured.',
    };
  }
  try {
    const res = await fetch(
      `${auth.restUrl}/properties?id=eq.${encodeURIComponent(propertyId)}&select=*&limit=1`,
      {
        method: 'GET',
        headers: {
          apikey: auth.apiKey,
          Authorization: `Bearer ${auth.bearer}`,
        },
      }
    );
    if (!res.ok) {
      const err = await parseSupabaseErrorResponse(res);
      return {
        ok: false,
        schemaMissing: err.schemaMissing,
        unauthorized: err.unauthorized,
        statusCode: res.status,
        error: err.message,
      };
    }
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    return { ok: true, data: Array.isArray(rows) && rows[0] ? rows[0] : null };
  } catch (err) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}

export async function sbCreateProperty(
  sbAccessToken: string | undefined,
  payload: {
    user_id: string;
    owner_email: string;
    owner_name: string;
    title: string;
    description: string;
    listing_type: string;
    property_type: string;
    price: number;
    location: string;
    bedrooms: number;
    bathrooms: number;
    area_sqm: number;
    image_url: string;
    contact_phone: string;
  }
): Promise<SupabaseRestResult<Record<string, unknown>>> {
  const auth = resolveSupabaseRestAuth(sbAccessToken);
  if (!auth) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: true,
      statusCode: 401,
      error: 'Supabase authentication is required to list a property.',
    };
  }
  try {
    const res = await fetch(`${auth.restUrl}/properties`, {
      method: 'POST',
      headers: {
        apikey: auth.apiKey,
        Authorization: `Bearer ${auth.bearer}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await parseSupabaseErrorResponse(res);
      return {
        ok: false,
        schemaMissing: err.schemaMissing,
        unauthorized: err.unauthorized,
        statusCode: res.status,
        error: err.message,
      };
    }
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows) || !rows[0]) {
      return {
        ok: false,
        schemaMissing: false,
        unauthorized: false,
        statusCode: 500,
        error: 'Supabase did not return the created property.',
      };
    }
    return { ok: true, data: rows[0] };
  } catch (err) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to save property in Supabase.',
    };
  }
}

export async function sbDeleteProperty(
  sbAccessToken: string | undefined,
  propertyId: string,
  supabaseUserId: string
): Promise<SupabaseRestResult<boolean>> {
  const auth = resolveSupabaseRestAuth(sbAccessToken);
  if (!auth) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: true,
      statusCode: 401,
      error: 'Supabase authentication is required.',
    };
  }
  try {
    const res = await fetch(
      `${auth.restUrl}/properties?id=eq.${encodeURIComponent(propertyId)}&user_id=eq.${encodeURIComponent(supabaseUserId)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: auth.apiKey,
          Authorization: `Bearer ${auth.bearer}`,
          Prefer: 'return=representation',
        },
      }
    );
    if (!res.ok) {
      const err = await parseSupabaseErrorResponse(res);
      return {
        ok: false,
        schemaMissing: err.schemaMissing,
        unauthorized: err.unauthorized,
        statusCode: res.status,
        error: err.message,
      };
    }
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    return { ok: true, data: Array.isArray(rows) && rows.length > 0 };
  } catch (err) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to delete property from Supabase.',
    };
  }
}

export async function sbListUserPropertyLikes(
  sbAccessToken: string | undefined,
  supabaseUserId: string
): Promise<SupabaseRestResult<Array<{ id: string; property_id: string; user_id: string; created_at: string }>>> {
  const auth = resolveSupabaseRestAuth(sbAccessToken);
  if (!auth) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: true,
      statusCode: 401,
      error: 'Supabase authentication is required.',
    };
  }
  try {
    const res = await fetch(
      `${auth.restUrl}/property_likes?user_id=eq.${encodeURIComponent(supabaseUserId)}&select=id,user_id,property_id,created_at&order=created_at.desc`,
      {
        method: 'GET',
        headers: {
          apikey: auth.apiKey,
          Authorization: `Bearer ${auth.bearer}`,
        },
      }
    );
    if (!res.ok) {
      const err = await parseSupabaseErrorResponse(res);
      return {
        ok: false,
        schemaMissing: err.schemaMissing,
        unauthorized: err.unauthorized,
        statusCode: res.status,
        error: err.message,
      };
    }
    const rows = (await res.json()) as Array<{
      id: string;
      property_id: string;
      user_id: string;
      created_at: string;
    }>;
    return { ok: true, data: Array.isArray(rows) ? rows : [] };
  } catch (err) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to fetch liked properties.',
    };
  }
}

export async function sbAddPropertyLike(
  sbAccessToken: string | undefined,
  supabaseUserId: string,
  propertyId: string
): Promise<SupabaseRestResult<{ liked: boolean }>> {
  const auth = resolveSupabaseRestAuth(sbAccessToken);
  if (!auth) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: true,
      statusCode: 401,
      error: 'Supabase authentication is required.',
    };
  }
  try {
    const res = await fetch(
      `${auth.restUrl}/property_likes?on_conflict=user_id,property_id`,
      {
        method: 'POST',
        headers: {
          apikey: auth.apiKey,
          Authorization: `Bearer ${auth.bearer}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=ignore-duplicates,return=representation',
        },
        body: JSON.stringify({
          user_id: supabaseUserId,
          property_id: propertyId,
        }),
      }
    );
    if (!res.ok) {
      const err = await parseSupabaseErrorResponse(res);
      return {
        ok: false,
        schemaMissing: err.schemaMissing,
        unauthorized: err.unauthorized,
        statusCode: res.status,
        error: err.message,
      };
    }
    return { ok: true, data: { liked: true } };
  } catch (err) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to save property like.',
    };
  }
}

export async function sbRemovePropertyLike(
  sbAccessToken: string | undefined,
  supabaseUserId: string,
  propertyId: string
): Promise<SupabaseRestResult<{ liked: boolean }>> {
  const auth = resolveSupabaseRestAuth(sbAccessToken);
  if (!auth) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: true,
      statusCode: 401,
      error: 'Supabase authentication is required.',
    };
  }
  try {
    const res = await fetch(
      `${auth.restUrl}/property_likes?user_id=eq.${encodeURIComponent(supabaseUserId)}&property_id=eq.${encodeURIComponent(propertyId)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: auth.apiKey,
          Authorization: `Bearer ${auth.bearer}`,
        },
      }
    );
    if (!res.ok) {
      const err = await parseSupabaseErrorResponse(res);
      return {
        ok: false,
        schemaMissing: err.schemaMissing,
        unauthorized: err.unauthorized,
        statusCode: res.status,
        error: err.message,
      };
    }
    return { ok: true, data: { liked: false } };
  } catch (err) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to remove property like.',
    };
  }
}

export async function sbCreateInquiry(
  sbAccessToken: string | undefined,
  payload: {
    auth_user_id: string | null;
    marketplace_user_id: string | null;
    full_name: string;
    email: string;
    phone?: string;
    category?: string;
    subject: string;
    message: string;
  }
): Promise<SupabaseRestResult<{ created: boolean }>> {
  const auth = resolveSupabaseRestAuth(sbAccessToken);
  if (!auth) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: 'Supabase REST endpoint is not configured.',
    };
  }
  try {
    const res = await fetch(`${auth.restUrl}/inquiries`, {
      method: 'POST',
      headers: {
        apikey: auth.apiKey,
        Authorization: `Bearer ${auth.bearer}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        auth_user_id: payload.auth_user_id,
        marketplace_user_id: payload.marketplace_user_id,
        full_name: payload.full_name,
        email: payload.email,
        phone: payload.phone || '',
        category: payload.category || 'general',
        subject: payload.subject,
        message: payload.message,
        status: 'new',
      }),
    });
    if (!res.ok) {
      const err = await parseSupabaseErrorResponse(res);
      return {
        ok: false,
        schemaMissing: err.schemaMissing,
        unauthorized: err.unauthorized,
        statusCode: res.status,
        error: err.message,
      };
    }
    return { ok: true, data: { created: true } };
  } catch (err) {
    return {
      ok: false,
      schemaMissing: false,
      unauthorized: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to submit inquiry to Supabase.',
    };
  }
}
