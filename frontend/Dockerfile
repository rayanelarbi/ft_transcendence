FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
ARG VITE_BACKEND_URL=/api
ENV VITE_BACKEND_URL=${VITE_BACKEND_URL}
RUN npm run build

FROM nginx:1.29-alpine
RUN apk add --no-cache openssl
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint.d/10-generate-local-certificate.sh /docker-entrypoint.d/10-generate-local-certificate.sh
RUN chmod +x /docker-entrypoint.d/10-generate-local-certificate.sh

EXPOSE 80 443
CMD ["nginx", "-g", "daemon off;"]
