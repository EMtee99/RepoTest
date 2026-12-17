import { useState } from "react";

export default function GroupManager({
  groups,
  selectedGroupId,
  disabled,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}) {
  const [newGroupName, setNewGroupName] = useState("");
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editingName, setEditingName] = useState("");

  async function createGroup(event) {
    event.preventDefault();
    const name = newGroupName.trim();
    if (name && await onCreate(name)) {
      setNewGroupName("");
    }
  }

  function startEditing(group) {
    setEditingGroupId(group.id);
    setEditingName(group.name);
  }

  async function saveGroup(event) {
    event.preventDefault();
    const name = editingName.trim();
    if (name && await onRename(editingGroupId, name)) {
      setEditingGroupId(null);
    }
  }

  function cancelEditing() {
    setEditingGroupId(null);
    setEditingName("");
  }

  return (
    <section className="group-section" aria-labelledby="groups-heading">
      <div className="group-section-heading">
        <h2 id="groups-heading">Your lists</h2>
        <span>Select a list to view its tasks. Deleting a list moves tasks to the default list.</span>
      </div>

      <form className="group-create-form" onSubmit={createGroup}>
        <label className="visually-hidden" htmlFor="new-group-name">New list name</label>
        <input
          id="new-group-name"
          type="text"
          placeholder="Name a new list"
          value={newGroupName}
          onChange={(event) => setNewGroupName(event.target.value)}
          disabled={disabled}
          required
        />
        <button type="submit" disabled={disabled || !newGroupName.trim()}>
          Add list
        </button>
      </form>

      <div className="group-list">
        {groups.map((group) => (
          <div
            className={`group-card${group.id === selectedGroupId ? " is-selected" : ""}`}
            key={group.id}
          >
            {editingGroupId === group.id ? (
              <form className="group-edit-form" onSubmit={saveGroup}>
                <label className="visually-hidden" htmlFor={`group-name-${group.id}`}>
                  Rename {group.name}
                </label>
                <input
                  id={`group-name-${group.id}`}
                  value={editingName}
                  onChange={(event) => setEditingName(event.target.value)}
                  disabled={disabled}
                  required
                  autoFocus
                />
                <button type="submit" disabled={disabled || !editingName.trim()}>
                  Save
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={cancelEditing}
                  disabled={disabled}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <button
                  className="group-select"
                  type="button"
                  onClick={() => onSelect(group.id)}
                  disabled={disabled}
                  aria-pressed={group.id === selectedGroupId}
                >
                  <span>{group.name}</span>
                  {group.isDefault && <small>Default</small>}
                </button>
                <div className="group-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => startEditing(group)}
                    disabled={disabled}
                    aria-label={`Rename ${group.name}`}
                  >
                    Rename
                  </button>
                  {!group.isDefault && (
                    <button
                      className="delete-button"
                      type="button"
                      onClick={() => onDelete(group)}
                      disabled={disabled}
                      aria-label={`Delete ${group.name}; its tasks will move to the default list`}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
