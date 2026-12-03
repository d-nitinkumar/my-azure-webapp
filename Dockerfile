
FROM node:22-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

ENV PORT=5173
ENV BASE_PATH=/
ENV VITE_API_BASE_URL=http://4.144.5.61

RUN npm run build

FROM nginx:alpine

COPY --from=build /app/dist/public /usr/share/nginx/html

RUN sed -i 's/listen       80;/listen       8080;/' /etc/nginx/conf.d/default.conf

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
