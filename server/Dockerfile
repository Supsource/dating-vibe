FROM node:24-bookworm-slim
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit
COPY utils/onboarding.ts /app/utils/onboarding.ts
COPY utils/compatibility.ts /app/utils/compatibility.ts
COPY server/src ./src
COPY supabase/migrations /app/supabase/migrations
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
USER node
EXPOSE 4000
CMD ["node","src/index.js"]
