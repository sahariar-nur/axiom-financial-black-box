export class ConfigurationError extends Error {
  constructor() {
    super("Server configuration is incomplete or invalid.");
    this.name = "ConfigurationError";
  }
}

export function readDatabaseUrl(source: Readonly<Record<string, string | undefined>> = process.env, key = "DATABASE_URL"): string {
  const value = source[key]?.trim();
  if (!value) throw new ConfigurationError();
  try {
    const parsed = new URL(value);
    if (!(["postgres:", "postgresql:"].includes(parsed.protocol)) || !parsed.hostname || !parsed.pathname || parsed.pathname === "/") {
      throw new ConfigurationError();
    }
    return value;
  } catch {
    throw new ConfigurationError();
  }
}
