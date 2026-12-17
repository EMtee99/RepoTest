import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";
import { createApp } from "../server/app.js";
import { TaskModel } from "../server/models/taskModel.js";

let server;
let baseUrl;
let taskModel;
let temporaryDirectory;

before(async () => {
  temporaryDirectory = await mkdtemp(join(tmpdir(), "reptest-tasks-"));
  taskModel = new TaskModel(join(temporaryDirectory, "tasks.sqlite"));
  server = createApp(taskModel).listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await once(server, "close");
  taskModel.close();
  await rm(temporaryDirectory, { recursive: true, force: true });
});

test("health endpoint remains available", async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("tasks can be created, listed, updated, and deleted", async () => {
  const emptyListResponse = await fetch(`${baseUrl}/api/tasks`);
  assert.equal(emptyListResponse.status, 200);
  assert.deepEqual(await emptyListResponse.json(), []);

  const createResponse = await fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "  Buy groceries  " }),
  });
  assert.equal(createResponse.status, 201);
  const createdTask = await createResponse.json();
  assert.equal(createdTask.title, "Buy groceries");
  assert.equal(createdTask.completed, false);
  assert.ok(createdTask.id);
  assert.ok(createdTask.createdAt);

  const listedTasks = await fetch(`${baseUrl}/api/tasks`).then((response) => response.json());
  assert.deepEqual(listedTasks, [createdTask]);

  const updateResponse = await fetch(`${baseUrl}/api/tasks/${createdTask.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Buy oat milk", completed: true }),
  });
  assert.equal(updateResponse.status, 200);
  assert.deepEqual(await updateResponse.json(), {
    ...createdTask,
    title: "Buy oat milk",
    completed: true,
  });

  const deleteResponse = await fetch(`${baseUrl}/api/tasks/${createdTask.id}`, {
    method: "DELETE",
  });
  assert.equal(deleteResponse.status, 204);
  assert.deepEqual(
    await fetch(`${baseUrl}/api/tasks`).then((response) => response.json()),
    [],
  );
});

test("empty titles and invalid task updates return clear errors", async () => {
  const createResponse = await fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "   " }),
  });
  assert.equal(createResponse.status, 400);
  assert.deepEqual(await createResponse.json(), { error: "Title must not be empty" });

  const updateResponse = await fetch(`${baseUrl}/api/tasks/999`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ completed: "yes" }),
  });
  assert.equal(updateResponse.status, 400);
  assert.deepEqual(await updateResponse.json(), { error: "Completed must be a boolean" });
});

test("missing tasks return a not-found error", async () => {
  const response = await fetch(`${baseUrl}/api/tasks/999`, { method: "DELETE" });
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Task not found" });
});

test("groups can be created, renamed, and deleted without losing their tasks", async () => {
  const defaultGroups = await fetch(`${baseUrl}/api/groups`).then((response) => response.json());
  assert.equal(defaultGroups.length, 1);
  const defaultGroup = defaultGroups[0];
  assert.equal(defaultGroup.name, "My Tasks");
  assert.equal(defaultGroup.isDefault, true);

  const emptyNameResponse = await fetch(`${baseUrl}/api/groups`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: " " }),
  });
  assert.equal(emptyNameResponse.status, 400);

  const createGroupResponse = await fetch(`${baseUrl}/api/groups`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Work" }),
  });
  assert.equal(createGroupResponse.status, 201);
  const workGroup = await createGroupResponse.json();

  const duplicateGroupResponse = await fetch(`${baseUrl}/api/groups`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "work" }),
  });
  assert.equal(duplicateGroupResponse.status, 409);

  const createTaskResponse = await fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Prepare report", groupId: workGroup.id }),
  });
  const workTask = await createTaskResponse.json();
  assert.equal(workTask.groupId, workGroup.id);
  assert.deepEqual(
    await fetch(`${baseUrl}/api/tasks?groupId=${workGroup.id}`).then((response) => response.json()),
    [workTask],
  );

  const renameResponse = await fetch(`${baseUrl}/api/groups/${workGroup.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Office" }),
  });
  assert.equal((await renameResponse.json()).name, "Office");

  const moveResponse = await fetch(`${baseUrl}/api/tasks/${workTask.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ groupId: defaultGroup.id }),
  });
  assert.equal((await moveResponse.json()).groupId, defaultGroup.id);

  const projectGroupResponse = await fetch(`${baseUrl}/api/groups`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Projects" }),
  });
  const projectGroup = await projectGroupResponse.json();
  const projectTask = await fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Plan milestone", groupId: projectGroup.id }),
  }).then((response) => response.json());

  const deleteGroupResponse = await fetch(`${baseUrl}/api/groups/${projectGroup.id}`, {
    method: "DELETE",
  });
  assert.equal(deleteGroupResponse.status, 204);
  const defaultTasks = await fetch(
    `${baseUrl}/api/tasks?groupId=${defaultGroup.id}`,
  ).then((response) => response.json());
  assert.deepEqual(defaultTasks.map((task) => task.id), [workTask.id, projectTask.id]);

  const deleteDefaultResponse = await fetch(`${baseUrl}/api/groups/${defaultGroup.id}`, {
    method: "DELETE",
  });
  assert.equal(deleteDefaultResponse.status, 400);

  await Promise.all([workTask, projectTask].map((task) =>
    fetch(`${baseUrl}/api/tasks/${task.id}`, { method: "DELETE" }),
  ));
});

test("existing tasks move into the default group during database migration", () => {
  const databasePath = join(temporaryDirectory, "legacy.sqlite");
  const legacyDatabase = new DatabaseSync(databasePath);
  legacyDatabase.exec(`
    CREATE TABLE tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )
  `);
  legacyDatabase.prepare("INSERT INTO tasks (title) VALUES (?)").run("Old task");
  legacyDatabase.close();

  const migratedModel = new TaskModel(databasePath);
  const [defaultGroup] = migratedModel.getGroups();
  const [migratedTask] = migratedModel.getAll();
  assert.equal(defaultGroup.name, "My Tasks");
  assert.equal(migratedTask.title, "Old task");
  assert.equal(migratedTask.groupId, defaultGroup.id);
  migratedModel.close();
});

test("tasks remain stored after reopening the SQLite database", () => {
  const databasePath = join(temporaryDirectory, "restart.sqlite");
  const firstModel = new TaskModel(databasePath);
  const savedTask = firstModel.create("Persist across restart");
  firstModel.close();

  const reopenedModel = new TaskModel(databasePath);
  assert.deepEqual(reopenedModel.getAll(), [savedTask]);
  reopenedModel.close();
});
