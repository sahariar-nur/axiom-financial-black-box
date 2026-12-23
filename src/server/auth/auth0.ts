import "server-only";
import { Auth0Client } from "@auth0/nextjs-auth0/server";
import { readAuth0Config } from "./auth0-config";

let client: Auth0Client | undefined;

export function getAuth0Client(): Auth0Client {
  if (!client) {
    const config = readAuth0Config();
    client = new Auth0Client(createAuth0ClientOptions(config));
  }
  return client;
}

export function createAuth0ClientOptions(config: ReturnType<typeof readAuth0Config>): NonNullable<ConstructorParameters<typeof Auth0Client>[0]> {
  const { production, ...auth0Options } = config;
  return {
      ...auth0Options,
      signInReturnToPath: "/dashboard",
      session: {
        rolling: true,
        absoluteDuration: 8 * 60 * 60,
        inactivityDuration: 30 * 60,
        cookie: {
          name: production ? "__Host-axiom-session" : "axiom-session-local",
          sameSite: "lax",
          secure: production,
          path: "/",
        },
      },
      transactionCookie: {
        sameSite: "lax",
        secure: production,
        path: "/",
      },
    };
}
