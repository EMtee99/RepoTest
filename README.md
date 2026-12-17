# RepoTest

A small to-do app built with React 19, Vite 6, Express 5, and SQLite.

## Requirements

Use Node.js 22.13 or newer. The backend uses Node's built-in `node:sqlite` module.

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

Open http://localhost:5173. The Vite development server proxies `/api` requests
to the backend at http://localhost:3001. The health endpoint is available at
http://localhost:3001/api/health.

Task lists and tasks are stored in `server/data/tasks.sqlite`, which is created
automatically and persists when the server restarts. Existing tasks are moved
into the default **My Tasks** list when the database is upgraded. Deleting another
list moves its tasks into **My Tasks**. The database file is ignored by Git.

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/groups` | List task groups |
| `POST` | `/api/groups` | Create a group with a non-empty `name` |
| `PATCH` | `/api/groups/:id` | Rename a group |
| `DELETE` | `/api/groups/:id` | Delete a group and move its tasks to the default group |
| `GET` | `/api/tasks` | List tasks |
| `GET` | `/api/tasks?groupId=:id` | List tasks in one group |
| `POST` | `/api/tasks` | Create a task with a non-empty `title` and optional `groupId` |
| `PATCH` | `/api/tasks/:id` | Update a task's `title`, `completed`, and/or `groupId` |
| `DELETE` | `/api/tasks/:id` | Delete a task |

Tasks include `id`, `title`, `completed`, `createdAt`, and `groupId`. Groups
include `id`, `name`, `isDefault`, `createdAt`, and `taskCount`. The default group
cannot be deleted. Invalid input and missing resources return a JSON response
with an `error` message.

## Tests

Run the API tests with:

```sh
npm test
```

Tests create a separate temporary SQLite database and remove it when finished.
Build the frontend with:

```sh
npm run build
```

Copy `.env.example` to `.env` to configure the backend port.
