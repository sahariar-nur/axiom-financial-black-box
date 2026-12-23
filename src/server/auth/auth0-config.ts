export class Auth0ConfigurationError extends Error {
  constructor() {
    super("Server authentication configuration is incomplete or invalid.");
    this.name = "Auth0ConfigurationError";
  }
}

export interface Auth0ServerConfig {
  readonly domain: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly secret: string;
  readonly appBaseUrl: string;
  readonly production: boolean;
}

export function readAuth0Config(
  source: Readonly<Record<string, string | undefined>> = process.env,
  production = process.env.NODE_ENV === "production",
): Auth0ServerConfig {
  const domainValue = source.AUTH0_DOMAIN?.trim();
  const clientId = source.AUTH0_CLIENT_ID?.trim();
  const clientSecret = source.AUTH0_CLIENT_SECRET?.trim();
  const secret = source.AUTH0_SECRET?.trim();
  const baseValue = source.APP_BASE_URL?.trim();
  if (!domainValue || !clientId || !clientSecret || !secret || !baseValue || !/^[a-f0-9]{64}$/i.test(secret)) {
    throw new Auth0ConfigurationError();
  }

  let domain: URL;
  let base: URL;
  try {
    domain = new URL(domainValue.includes("://") ? domainValue : `https://${domainValue}`);
    base = new URL(baseValue);
  } catch {
    throw new Auth0ConfigurationError();
  }

  const hostname = domain.hostname.toLowerCase();
  if (domain.protocol !== "https:" || domain.username || domain.password || domain.port || domain.search || domain.hash || domain.pathname !== "/" || !hostname || hostname === "localhost") {
    throw new Auth0ConfigurationError();
  }
  if (base.username || base.password || base.search || base.hash || base.pathname !== "/") throw new Auth0ConfigurationError();
  const loopbackHttp = base.protocol === "http:" && isLoopback(hostnameOf(base));
  if (base.protocol !== "https:" && !loopbackHttp) {
    throw new Auth0ConfigurationError();
  }

  return { domain: domain.hostname, clientId, clientSecret, secret, appBaseUrl: base.origin, production: production && !loopbackHttp };
}

function hostnameOf(value: URL): string {
  return value.hostname.replace(/^\[|\]$/g, "").toLowerCase();
}

function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}
