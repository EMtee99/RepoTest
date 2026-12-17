import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const defaultDatabasePath = fileURLToPath(new URL("../data/tasks.sqlite", import.meta.url));

export class TaskModel {
  constructor(databasePath = defaultDatabasePath) {
    if (databasePath !== ":memory:") {
      mkdirSync(dirname(databasePath), { recursive: true });
    }

    this.database = new DatabaseSync(databasePath);
    this.database.exec("PRAGMA foreign_keys = ON");
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )
    `);

    let defaultGroup = this.database
      .prepare("SELECT id FROM groups WHERE is_default = 1")
      .get();
    if (!defaultGroup) {
      const existingDefault = this.database
        .prepare("SELECT id FROM groups WHERE name = ? COLLATE NOCASE")
        .get("My Tasks");
      if (existingDefault) {
        this.database
          .prepare("UPDATE groups SET is_default = 1 WHERE id = ?")
          .run(existingDefault.id);
        defaultGroup = existingDefault;
      } else {
        const result = this.database
          .prepare("INSERT INTO groups (name, is_default) VALUES (?, 1)")
          .run("My Tasks");
        defaultGroup = { id: Number(result.lastInsertRowid) };
      }
    }
    this.defaultGroupId = defaultGroup.id;

    this.database.exec(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        group_id INTEGER NOT NULL REFERENCES groups(id)
      )
    `);

    const taskColumns = this.database.prepare("PRAGMA table_info(tasks)").all();
    if (!taskColumns.some((column) => column.name === "group_id")) {
      this.database.exec(
        "ALTER TABLE tasks ADD COLUMN group_id INTEGER REFERENCES groups(id)",
      );
    }
    this.database
      .prepare("UPDATE tasks SET group_id = ? WHERE group_id IS NULL")
      .run(this.defaultGroupId);
    this.database.exec(
      "CREATE INDEX IF NOT EXISTS tasks_group_id_idx ON tasks(group_id)",
    );
  }

  getGroups() {
    return this.database
      .prepare(`
        SELECT
          groups.id,
          groups.name,
          groups.is_default,
          groups.created_at,
          (SELECT COUNT(*) FROM tasks WHERE tasks.group_id = groups.id) AS task_count
        FROM groups
        ORDER BY groups.is_default DESC, groups.id
      `)
      .all()
      .map(toGroup);
  }

  getGroupById(id) {
    const row = this.database
      .prepare(`
        SELECT
          groups.id,
          groups.name,
          groups.is_default,
          groups.created_at,
          (SELECT COUNT(*) FROM tasks WHERE tasks.group_id = groups.id) AS task_count
        FROM groups
        WHERE groups.id = ?
      `)
      .get(id);
    return row ? toGroup(row) : null;
  }

  hasGroupName(name, exceptId = null) {
    const row = exceptId === null
      ? this.database
        .prepare("SELECT id FROM groups WHERE name = ? COLLATE NOCASE")
        .get(name)
      : this.database
        .prepare("SELECT id FROM groups WHERE name = ? COLLATE NOCASE AND id != ?")
        .get(name, exceptId);
    return Boolean(row);
  }

  createGroup(name) {
    const result = this.database
      .prepare("INSERT INTO groups (name) VALUES (?)")
      .run(name);
    return this.getGroupById(Number(result.lastInsertRowid));
  }

  updateGroup(id, name) {
    const currentGroup = this.getGroupById(id);
    if (!currentGroup) {
      return null;
    }

    this.database.prepare("UPDATE groups SET name = ? WHERE id = ?").run(name, id);
    return this.getGroupById(id);
  }

  deleteGroup(id) {
    const group = this.getGroupById(id);
    if (!group || group.isDefault) {
      return false;
    }

    this.database.exec("BEGIN");
    try {
      this.database
        .prepare("UPDATE tasks SET group_id = ? WHERE group_id = ?")
        .run(this.defaultGroupId, id);
      this.database.prepare("DELETE FROM groups WHERE id = ?").run(id);
      this.database.exec("COMMIT");
      return true;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  getAll(groupId = null) {
    const statement = groupId === null
      ? this.database.prepare(`
        SELECT id, title, completed, created_at, group_id
        FROM tasks
        ORDER BY id
      `)
      : this.database.prepare(`
        SELECT id, title, completed, created_at, group_id
        FROM tasks
        WHERE group_id = ?
        ORDER BY id
      `);
    const rows = groupId === null ? statement.all() : statement.all(groupId);
    return rows.map(toTask);
  }

  getById(id) {
    const row = this.database
      .prepare(`
        SELECT id, title, completed, created_at, group_id
        FROM tasks
        WHERE id = ?
      `)
      .get(id);
    return row ? toTask(row) : null;
  }

  create(title, groupId = this.defaultGroupId) {
    const result = this.database
      .prepare("INSERT INTO tasks (title, group_id) VALUES (?, ?)")
      .run(title, groupId);
    return this.getById(Number(result.lastInsertRowid));
  }

  update(id, changes) {
    const currentTask = this.getById(id);
    if (!currentTask) {
      return null;
    }

    const title = changes.title ?? currentTask.title;
    const completed = changes.completed ?? currentTask.completed;
    const groupId = changes.groupId ?? currentTask.groupId;
    this.database
      .prepare("UPDATE tasks SET title = ?, completed = ?, group_id = ? WHERE id = ?")
      .run(title, Number(completed), groupId, id);
    return this.getById(id);
  }

  delete(id) {
    return this.database.prepare("DELETE FROM tasks WHERE id = ?").run(id).changes > 0;
  }

  close() {
    this.database.close();
  }
}

function toGroup(row) {
  return {
    id: row.id,
    name: row.name,
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
    taskCount: row.task_count,
  };
}

function toTask(row) {
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    createdAt: row.created_at,
    groupId: row.group_id,
  };
}
