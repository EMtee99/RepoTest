# RepoTest

## Install

Install the dependencies from the repository root:

```sh
npm install
```

## Run

Start the backend and frontend in separate terminals:

```sh
npm run dev:server
```

```sh
npm run dev:client
```

The Vite frontend is available at http://localhost:5173, and the backend health
endpoint is available at http://localhost:3001/api/health.

Copy `.env.example` to `.env` to configure the backend port.