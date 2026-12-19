FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY css ./css
COPY js ./js
COPY index.html app.html ./
USER node
EXPOSE 3000
CMD ["node", "server/index.js"]
