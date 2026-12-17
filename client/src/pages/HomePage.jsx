import { useEffect, useState } from "react";
import GroupManager from "../components/GroupManager.jsx";
import TaskForm from "../components/TaskForm.jsx";
import TaskList from "../components/TaskList.jsx";

async function request(path, options) {
  const response = await fetch(path, options);

  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.error || "The request could not be completed.");
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

function jsonOptions(method, body) {
  return {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

export default function HomePage() {
  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [groupsReloadToken, setGroupsReloadToken] = useState(0);
  const [tasksReloadToken, setTasksReloadToken] = useState(0);

  useEffect(() => {
    let isActive = true;

    async function loadGroups() {
      setIsLoadingGroups(true);
      setError("");

      try {
        const savedGroups = await request("/api/groups");
        if (isActive) {
          setGroups(savedGroups);
          setSelectedGroupId((currentGroupId) => {
            if (savedGroups.some((group) => group.id === currentGroupId)) {
              return currentGroupId;
            }
            return savedGroups.find((group) => group.isDefault)?.id
              ?? savedGroups[0]?.id
              ?? null;
          });
        }
      } catch (loadError) {
        if (isActive) {
          setError(loadError.message);
        }
      } finally {
        if (isActive) {
          setIsLoadingGroups(false);
        }
      }
    }

    loadGroups();
    return () => {
      isActive = false;
    };
  }, [groupsReloadToken]);

  useEffect(() => {
    let isActive = true;

    async function loadTasks() {
      if (selectedGroupId === null) {
        setTasks([]);
        setIsLoadingTasks(false);
        return;
      }

      setIsLoadingTasks(true);
      setError("");

      try {
        const savedTasks = await request(`/api/tasks?groupId=${selectedGroupId}`);
        if (isActive) {
          setTasks(savedTasks);
        }
      } catch (loadError) {
        if (isActive) {
          setError(loadError.message);
        }
      } finally {
        if (isActive) {
          setIsLoadingTasks(false);
        }
      }
    }

    loadTasks();
    return () => {
      isActive = false;
    };
  }, [selectedGroupId, tasksReloadToken]);

  async function performAction(action) {
    setError("");
    setIsSaving(true);

    try {
      await action();
      return true;
    } catch (actionError) {
      setError(actionError.message);
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  function addGroup(name) {
    return performAction(async () => {
      const group = await request("/api/groups", jsonOptions("POST", { name }));
      setGroups((currentGroups) => [...currentGroups, group]);
      setSelectedGroupId(group.id);
      setTasks([]);
    });
  }

  function renameGroup(id, name) {
    return performAction(async () => {
      const group = await request(`/api/groups/${id}`, jsonOptions("PATCH", { name }));
      setGroups((currentGroups) =>
        currentGroups.map((currentGroup) => currentGroup.id === id ? group : currentGroup),
      );
    });
  }

  function deleteGroup(group) {
    return performAction(async () => {
      await request(`/api/groups/${group.id}`, { method: "DELETE" });
      setGroups((currentGroups) => currentGroups.filter(
        (currentGroup) => currentGroup.id !== group.id,
      ));

      const defaultGroup = groups.find((currentGroup) => currentGroup.isDefault);
      if (selectedGroupId === group.id) {
        setSelectedGroupId(defaultGroup?.id ?? null);
      } else if (selectedGroupId === defaultGroup?.id) {
        const defaultTasks = await request(`/api/tasks?groupId=${defaultGroup.id}`);
        setTasks(defaultTasks);
      }
    });
  }

  function addTask(title) {
    return performAction(async () => {
      const task = await request(
        "/api/tasks",
        jsonOptions("POST", { title, groupId: selectedGroupId }),
      );
      setTasks((currentTasks) => [...currentTasks, task]);
    });
  }

  function updateTask(id, changes) {
    return performAction(async () => {
      const task = await request(`/api/tasks/${id}`, jsonOptions("PATCH", changes));
      setTasks((currentTasks) => task.groupId === selectedGroupId
        ? currentTasks.map((currentTask) => currentTask.id === id ? task : currentTask)
        : currentTasks.filter((currentTask) => currentTask.id !== id));
    });
  }

  function deleteTask(id) {
    return performAction(async () => {
      await request(`/api/tasks/${id}`, { method: "DELETE" });
      setTasks((currentTasks) => currentTasks.filter((task) => task.id !== id));
    });
  }

  return (
    <main className="todo-app">
      <header className="page-header">
        <p className="eyebrow">YOUR DAY, IN FOCUS</p>
        <h1>To-do list</h1>
        <p className="page-description">Keep tasks organized in separate lists.</p>
      </header>

      {error && (
        <div className="error-message" role="alert">
          <span>{error}</span>
          <button
            className="text-button"
            type="button"
            onClick={() => {
              setGroupsReloadToken((token) => token + 1);
              setTasksReloadToken((token) => token + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}

      {isLoadingGroups ? (
        <p className="status-message" role="status">Loading lists...</p>
      ) : (
        <>
          <GroupManager
            groups={groups}
            selectedGroupId={selectedGroupId}
            disabled={isSaving}
            onSelect={setSelectedGroupId}
            onCreate={addGroup}
            onRename={renameGroup}
            onDelete={deleteGroup}
          />
          {groups.length === 0 ? (
            <p className="empty-state">Create a list to start organizing tasks.</p>
          ) : (
            <>
              <TaskForm onAdd={addTask} disabled={isSaving || isLoadingTasks} />
              {isLoadingTasks ? (
                <p className="status-message" role="status">Loading tasks...</p>
              ) : tasks.length === 0 ? (
                <p className="empty-state">This list is empty. Add a task above to get started.</p>
              ) : (
                <>
                  <div className="list-heading">
                    <h2>{groups.find((group) => group.id === selectedGroupId)?.name}</h2>
                    <span>{tasks.length} {tasks.length === 1 ? "task" : "tasks"}</span>
                  </div>
                  <TaskList
                    tasks={tasks}
                    groups={groups}
                    disabled={isSaving}
                    onToggle={(task) => updateTask(task.id, { completed: !task.completed })}
                    onUpdate={updateTask}
                    onDelete={deleteTask}
                  />
                </>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
