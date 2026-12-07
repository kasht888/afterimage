FROM node:22-alpine

WORKDIR /app

# Copy only the self-contained runtime files (zero npm dependencies!)
COPY package.json ./
COPY src ./src
COPY public ./public
COPY skills ./skills
COPY vendor ./vendor

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV DATA_DIR=/data

RUN mkdir -p /data /app/.cache

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-3000}/health"' || exit 1

CMD ["node", "src/server.js"]
