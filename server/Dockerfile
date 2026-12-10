# Umiko sunucusu — Railway. Veri imajda yok: DATA_DIR=/data bir Railway Volume'dur.
FROM node:24-alpine
WORKDIR /app
RUN apk add --no-cache tzdata
ENV NODE_ENV=production TZ=Europe/Istanbul DATA_DIR=/data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY app.js index.js ./
EXPOSE 3000
CMD ["node", "index.js"]
