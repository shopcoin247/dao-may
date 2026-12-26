# Một gói duy nhất: giao diện, API và kết nối nhiều người chơi.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx vite build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8800
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
COPY --from=build /app/database ./database
USER node
EXPOSE 8800
HEALTHCHECK --interval=20s --timeout=4s --retries=5 CMD wget -qO- http://127.0.0.1:8800/healthz || exit 1
CMD ["node", "server/src/main.ts"]
