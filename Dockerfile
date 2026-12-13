FROM node:24-alpine AS web
WORKDIR /client
COPY client/package.json client/pnpm-lock.yaml ./
RUN corepack pnpm@10 install --frozen-lockfile
COPY client/ .
ARG VITE_GOOGLE_CLIENT_ID
RUN corepack pnpm@10 build

FROM golang:1.27.5 AS backend
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY server/src/ server/src/
RUN CGO_ENABLED=0 go build -o /explorers ./server/src

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=backend /explorers /explorers
COPY --from=web /client/dist /client/dist
ENV EXPLORERS_ADDR=:4001 EXPLORERS_WEB_DIR=/client/dist
EXPOSE 4001
ENTRYPOINT ["/explorers"]
