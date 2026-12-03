
FROM node:22-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

ENV PORT=5173
ENV BASE_PATH=/

RUN npm run build

FROM nginx:alpine

COPY --from=build /app/dist/public /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

RUN mkdir -p /var/www/certbot/.well-known/acme-challenge

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
