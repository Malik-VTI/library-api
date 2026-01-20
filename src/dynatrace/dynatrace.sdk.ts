import * as Sdk from '@dynatrace/oneagent-sdk';

export const DynatraceApi = Sdk.createInstance();

// Useful when debugging why SQL spans don't show up.
DynatraceApi.setLoggingCallbacks({
  warning: (msg) => console.warn(`[dynatrace-sdk] ${msg}`),
  error: (msg) => console.error(`[dynatrace-sdk] ${msg}`),
});

export function dynatraceIsActive(): boolean {
  return DynatraceApi.getCurrentState() === Sdk.SDKState.ACTIVE;
}

export function buildPostgresDbInfoFromEnv(): Sdk.DatabaseInfo | null {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;

  // Expected forms:
  // - postgres://user:pass@host:5432/dbname?schema=public
  // - postgresql://...
  try {
    const url = new URL(databaseUrl);
    const dbName = (url.pathname || '').replace(/^\//, '') || 'postgres';
    const host = url.hostname;
    const port = url.port ? Number(url.port) : undefined;

    if (!host) return null;

    return {
      name: dbName,
      vendor: Sdk.DatabaseVendor.POSTGRESQL,
      host,
      ...(port ? { port } : {}),
    };
  } catch {
    return null;
  }
}


