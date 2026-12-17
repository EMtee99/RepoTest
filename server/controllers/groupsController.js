export function createGroupsController(taskModel) {
  return {
    list(_request, response) {
      response.json(taskModel.getGroups());
    },

    create(request, response) {
      const name = request.body?.name;
      if (typeof name !== "string" || name.trim().length === 0) {
        return response.status(400).json({ error: "Group name must not be empty" });
      }

      const trimmedName = name.trim();
      if (taskModel.hasGroupName(trimmedName)) {
        return response.status(409).json({ error: "A group with this name already exists" });
      }

      response.status(201).json(taskModel.createGroup(trimmedName));
    },

    update(request, response) {
      const id = Number(request.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return response.status(404).json({ error: "Group not found" });
      }

      const name = request.body?.name;
      if (typeof name !== "string" || name.trim().length === 0) {
        return response.status(400).json({ error: "Group name must not be empty" });
      }

      const group = taskModel.getGroupById(id);
      if (!group) {
        return response.status(404).json({ error: "Group not found" });
      }

      const trimmedName = name.trim();
      if (taskModel.hasGroupName(trimmedName, id)) {
        return response.status(409).json({ error: "A group with this name already exists" });
      }

      response.json(taskModel.updateGroup(id, trimmedName));
    },

    remove(request, response) {
      const id = Number(request.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return response.status(404).json({ error: "Group not found" });
      }

      const group = taskModel.getGroupById(id);
      if (!group) {
        return response.status(404).json({ error: "Group not found" });
      }
      if (group.isDefault) {
        return response.status(400).json({ error: "The default group cannot be deleted" });
      }

      taskModel.deleteGroup(id);
      response.status(204).end();
    },
  };
}
