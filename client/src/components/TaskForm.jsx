import { useState } from "react";

export default function TaskForm({ onAdd, disabled }) {
  const [title, setTitle] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const newTitle = title.trim();
    if (!newTitle) {
      return;
    }

    if (await onAdd(newTitle)) {
      setTitle("");
    }
  }

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <label className="visually-hidden" htmlFor="new-task-title">New task</label>
      <input
        id="new-task-title"
        name="title"
        type="text"
        placeholder="e.g. Plan the week"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        disabled={disabled}
        required
      />
      <button type="submit" disabled={disabled || !title.trim()}>
        Add task
      </button>
    </form>
  );
}
