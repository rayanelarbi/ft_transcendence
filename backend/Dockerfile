FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run typecheck

ENV NODE_ENV=production
EXPOSE 3000

CMD ["npm", "start"]