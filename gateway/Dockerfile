FROM node:24-bookworm-slim
WORKDIR /app
COPY --chmod=0444 server.js biblioteca.js saida.js index.html app.js ./
USER node
CMD ["node","server.js"]
