FROM node:22-bookworm-slim AS build
WORKDIR /src
COPY package*.json ./
RUN npm install --include=dev --no-audit --no-fund
COPY . .
ENV NODE_OPTIONS=--max-old-space-size=512
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080
RUN npm init -y && npm pkg set type=module && npm install --omit=dev --no-audit --no-fund --save-exact qrcode@1.5.4 jpeg-js@0.4.4
COPY --from=build /src/dist ./dist
COPY functions/create.js ./functions/create.js
COPY oracle/server.mjs ./oracle/server.mjs
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "Promise.all(['/health','/','/create?q=health'].map(p=>fetch('http://127.0.0.1:8080'+p))).then(r=>process.exit(r.every(x=>x.ok)?0:1)).catch(()=>process.exit(1))"
CMD ["node","oracle/server.mjs"]
