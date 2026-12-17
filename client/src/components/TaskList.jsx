import TaskItem from "./TaskItem.jsx";

export default function TaskList({
  tasks,
  groups,
  disabled,
  onToggle,
  onUpdate,
  onDelete,
}) {
  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          groups={groups}
          disabled={disabled}
          onToggle={onToggle}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}
