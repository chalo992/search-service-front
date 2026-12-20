# Front (Next.js) del Search Service
FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Las variables NEXT_PUBLIC_* se "hornean" en el build.
# - En local (docker compose): la URL del back llega como argumento y las de Auth0
#   se toman de .env.local.
# - En Coolify (.env.local no está en git): todas llegan como build args desde
#   Environment Variables. Solo se escriben las que vienen con valor, así no pisan
#   a .env.local cuando se construye en local.
ARG NEXT_PUBLIC_API_URL=http://localhost
ARG NEXT_PUBLIC_AUTH0_DOMAIN=
ARG NEXT_PUBLIC_AUTH0_CLIENT_ID=
ARG NEXT_PUBLIC_AUTH0_AUDIENCE=
ARG NEXT_PUBLIC_AUTH0_CONNECTION=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN : > .env.production.local && \
    for v in NEXT_PUBLIC_AUTH0_DOMAIN NEXT_PUBLIC_AUTH0_CLIENT_ID NEXT_PUBLIC_AUTH0_AUDIENCE NEXT_PUBLIC_AUTH0_CONNECTION; do \
      val=$(printenv "$v" || true); \
      if [ -n "$val" ]; then echo "$v=$val" >> .env.production.local; fi; \
    done
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3001
CMD ["npm", "start"]
