FROM oven/bun:1
WORKDIR /app
COPY server.ts index.html ./
COPY assets ./assets
CMD ["bun","server.ts"]
