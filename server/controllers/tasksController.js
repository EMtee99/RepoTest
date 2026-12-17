export function createTasksController(taskModel) {
  return {
    list(request, response) {
      if (request.query.groupId === undefined) {
        return response.json(taskModel.getAll());
      }

      const groupId = Number(request.query.groupId);
      if (!Number.isSafeInteger(groupId) || groupId < 1) {
        return response.status(400).json({ error: "groupId must be a positive integer" });
      }
      if (!taskModel.getGroupById(groupId)) {
        return response.status(404).json({ error: "Group not found" });
      }

      response.json(taskModel.getAll(groupId));
    },

    create(request, response) {
      const title = request.body?.title;
      if (typeof title !== "string" || title.trim().length === 0) {
        return response.status(400).json({ error: "Title must not be empty" });
      }

      let groupId;
      if (Object.hasOwn(request.body ?? {}, "groupId")) {
        groupId = request.body.groupId;
        if (!Number.isSafeInteger(groupId) || groupId < 1) {
          return response.status(400).json({ error: "groupId must be a positive integer" });
        }
        if (!taskModel.getGroupById(groupId)) {
          return response.status(404).json({ error: "Group not found" });
        }
      }

      response.status(201).json(taskModel.create(title.trim(), groupId));
    },

    update(request, response) {
      const { title, completed } = request.body ?? {};
      const changes = {};
      const id = Number(request.params.id);

      if (Object.hasOwn(request.body ?? {}, "title")) {
        if (typeof title !== "string" || title.trim().length === 0) {
          return response.status(400).json({ error: "Title must not be empty" });
        }
        changes.title = title.trim();
      }

      if (Object.hasOwn(request.body ?? {}, "completed")) {
        if (typeof completed !== "boolean") {
          return response.status(400).json({ error: "Completed must be a boolean" });
        }
        changes.completed = completed;
      }

      if (Object.hasOwn(request.body ?? {}, "groupId")) {
        if (!Number.isSafeInteger(request.body.groupId) || request.body.groupId < 1) {
          return response.status(400).json({ error: "groupId must be a positive integer" });
        }
        if (!taskModel.getGroupById(request.body.groupId)) {
          return response.status(404).json({ error: "Group not found" });
        }
        changes.groupId = request.body.groupId;
      }

      if (Object.keys(changes).length === 0) {
        return response.status(400).json({
          error: "Provide a title, completed value, or groupId",
        });
      }

      if (!Number.isSafeInteger(id) || id < 1) {
        return response.status(404).json({ error: "Task not found" });
      }

      const task = taskModel.update(id, changes);
      if (!task) {
        return response.status(404).json({ error: "Task not found" });
      }

      response.json(task);
    },

    remove(request, response) {
      const id = Number(request.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return response.status(404).json({ error: "Task not found" });
      }

      const deleted = taskModel.delete(id);
      if (!deleted) {
        return response.status(404).json({ error: "Task not found" });
      }

      response.status(204).end();
    },
  };
}
