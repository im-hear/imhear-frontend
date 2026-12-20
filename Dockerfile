FROM node:26.13.1-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
FROM nginx:stable-alpine AS runtime-base
ENV BACKEND_UPSTREAM=host.docker.internal:8080
COPY nginx.conf /etc/nginx/templates/default.conf.template
RUN envsubst '${BACKEND_UPSTREAM}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf && nginx -t
EXPOSE 80

# CI consumes the dist produced by its successful quality job.
FROM runtime-base AS ci-runtime
COPY dist /usr/share/nginx/html

# The default standalone image keeps its own source build.
FROM runtime-base AS production
COPY --from=build /app/dist /usr/share/nginx/html
