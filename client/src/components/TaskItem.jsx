import { useState } from "react";

export default function TaskItem({
  task,
  groups,
  disabled,
  onToggle,
  onUpdate,
  onDelete,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(task.title);

  async function saveEdit(event) {
    event.preventDefault();
    const updatedTitle = title.trim();
    if (!updatedTitle) {
      return;
    }

    if (await onUpdate(task.id, { title: updatedTitle })) {
      setIsEditing(false);
    }
  }

  function cancelEdit() {
    setTitle(task.title);
    setIsEditing(false);
  }

  return (
    <li className={`task-item${task.completed ? " is-completed" : ""}`}>
      {isEditing ? (
        <form className="edit-task-form" onSubmit={saveEdit}>
          <label className="visually-hidden" htmlFor={`edit-task-${task.id}`}>
            Edit {task.title}
          </label>
          <input
            id={`edit-task-${task.id}`}
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={disabled}
            required
            autoFocus
          />
          <button type="submit" disabled={disabled || !title.trim()}>Save</button>
          <button className="secondary-button" type="button" onClick={cancelEdit} disabled={disabled}>
            Cancel
          </button>
        </form>
      ) : (
        <>
          <label className="task-label">
            <input
              type="checkbox"
              checked={task.completed}
              onChange={() => onToggle(task)}
              disabled={disabled}
            />
            <span>{task.title}</span>
          </label>
          <div className="task-actions">
            <label className="visually-hidden" htmlFor={`move-task-${task.id}`}>
              Move {task.title} to a different list
            </label>
            <select
              id={`move-task-${task.id}`}
              className="move-task-select"
              value={task.groupId}
              onChange={(event) => onUpdate(task.id, { groupId: Number(event.target.value) })}
              disabled={disabled}
            >
              {groups.map((group) => (
                <option key={group.id} value={group.id}>{group.name}</option>
              ))}
            </select>
            <button
              className="secondary-button"
              type="button"
              onClick={() => setIsEditing(true)}
              disabled={disabled}
              aria-label={`Edit ${task.title}`}
            >
              Edit
            </button>
            <button
              className="delete-button"
              type="button"
              onClick={() => onDelete(task.id)}
              disabled={disabled}
              aria-label={`Delete ${task.title}`}
            >
              Delete
            </button>
          </div>
        </>
      )}
    </li>
  );
}
