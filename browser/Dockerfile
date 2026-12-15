FROM node:24-bookworm-slim
WORKDIR /app
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/browsers
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund && \
    ./node_modules/.bin/playwright install --with-deps --only-shell chromium && \
    chmod -R a+rX /opt/browsers
COPY *.js ./
USER node
CMD ["node", "captura.js"]
