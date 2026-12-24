FROM node:24-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
# The Railway pre-deploy migration runs from this image. Keep the migration
# runner and its SQL inputs available without copying the full source tree.
COPY --from=build /app/src/server/db/migrate.ts ./src/server/db/migrate.ts
COPY --from=build /app/src/server/env.ts ./src/server/env.ts
COPY --from=build /app/db/migrations ./db/migrations
EXPOSE 3000
CMD ["npm", "run", "start", "--", "-p", "3000"]
