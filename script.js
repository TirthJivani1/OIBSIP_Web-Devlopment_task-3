const STORAGE_KEY = 'todoflow-tasks';
const THEME_KEY = 'todoflow-theme';
const PRIORITY_WEIGHT = { High: 3, Medium: 2, Low: 1 };

const state = {
  tasks: loadTasks(),
  searchTerm: '',
  filterValue: 'all',
  sortValue: 'newest',
  editingTaskId: null,
  toastTimers: new Set(),
};

const elements = {
  taskForm: document.getElementById('taskForm'),
  taskId: document.getElementById('taskId'),
  taskTitle: document.getElementById('taskTitle'),
  taskDescription: document.getElementById('taskDescription'),
  taskDueDate: document.getElementById('taskDueDate'),
  taskDueTime: document.getElementById('taskDueTime'),
  taskPriority: document.getElementById('taskPriority'),
  formError: document.getElementById('formError'),
  clearFormBtn: document.getElementById('clearFormBtn'),
  searchInput: document.getElementById('searchInput'),
  filterSelect: document.getElementById('filterSelect'),
  sortSelect: document.getElementById('sortSelect'),
  pendingTasks: document.getElementById('pendingTasks'),
  completedTasks: document.getElementById('completedTasks'),
  pendingCount: document.getElementById('pendingCount'),
  completedCount: document.getElementById('completedCount'),
  totalCount: document.getElementById('totalCount'),
  completionRate: document.getElementById('completionRate'),
  pendingSectionCount: document.getElementById('pendingSectionCount'),
  completedSectionCount: document.getElementById('completedSectionCount'),
  progressBar: document.getElementById('progressBar'),
  progressLabel: document.getElementById('progressLabel'),
  toastContainer: document.getElementById('toastContainer'),
  themeToggle: document.getElementById('themeToggle'),
  exportBtn: document.getElementById('exportBtn'),
  importBtn: document.getElementById('importBtn'),
  importInput: document.getElementById('importInput'),
  editModal: document.getElementById('editModal'),
  editForm: document.getElementById('editForm'),
  editTaskId: document.getElementById('editTaskId'),
  editTaskTitle: document.getElementById('editTaskTitle'),
  editTaskDescription: document.getElementById('editTaskDescription'),
  editTaskDueDate: document.getElementById('editTaskDueDate'),
  editTaskPriority: document.getElementById('editTaskPriority'),
  editFormError: document.getElementById('editFormError'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  cancelEditBtn: document.getElementById('cancelEditBtn'),
};

initializeApp();

function initializeApp() {
  applySavedTheme();
  bindEvents();
  renderTasks();
}

function bindEvents() {
  elements.taskForm.addEventListener('submit', handleTaskSubmit);
  elements.clearFormBtn.addEventListener('click', clearFields);
  elements.searchInput.addEventListener('input', (event) => {
    searchTasks(event.target.value);
  });
  elements.filterSelect.addEventListener('change', (event) => {
    filterTasks(event.target.value);
  });
  elements.sortSelect.addEventListener('change', (event) => {
    sortTasks(event.target.value);
  });
  elements.themeToggle.addEventListener('click', toggleTheme);
  elements.exportBtn.addEventListener('click', exportTasks);
  elements.importBtn.addEventListener('click', () => elements.importInput.click());
  elements.importInput.addEventListener('change', importTasks);
  elements.editForm.addEventListener('submit', handleEditSubmit);
  elements.closeModalBtn.addEventListener('click', closeEditModal);
  elements.cancelEditBtn.addEventListener('click', closeEditModal);
  elements.editModal.addEventListener('click', handleModalBackdropClick);
  document.addEventListener('keydown', handleGlobalShortcuts);
}

function handleTaskSubmit(event) {
  event.preventDefault();
  addTask();
}

function addTask() {
  const title = elements.taskTitle.value.trim();
  const description = elements.taskDescription.value.trim();
  const dueDate = elements.taskDueDate.value;
  const dueTime = elements.taskDueTime.value;
  const priority = elements.taskPriority.value;

  if (!validateTaskTitle(title, elements.formError)) {
    return;
  }

  if (state.editingTaskId) {
    editTask({ id: state.editingTaskId, title, description, dueDate, dueTime, priority });
    return;
  }

  const task = {
    id: crypto.randomUUID(),
    title,
    description,
    dueDate,
    dueTime,
    priority,
    status: 'pending',
    createdAt: new Date().toISOString(),
    completedAt: null,
  };

  state.tasks = [task, ...state.tasks];
  updateTasks();
  saveTasks();
  clearFields();
  showNotification('Task added successfully', 'success');
}

function editTask(updatedTask) {
  state.tasks = state.tasks.map((task) => {
    if (task.id !== updatedTask.id) {
      return task;
    }

    return {
      ...task,
      title: updatedTask.title,
      description: updatedTask.description,
      dueDate: updatedTask.dueDate,
      dueTime: updatedTask.dueTime,
      priority: updatedTask.priority,
      updatedAt: new Date().toISOString(),
    };
  });

  updateTasks();
  saveTasks();
  closeEditModal();
  clearFields();
  showNotification('Task updated successfully', 'success');
}

function deleteTask(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) {
    return;
  }

  const confirmed = window.confirm(`Delete "${task.title}" permanently?`);
  if (!confirmed) {
    return;
  }

  state.tasks = state.tasks.filter((item) => item.id !== taskId);
  updateTasks();
  saveTasks();
  showNotification('Task deleted successfully', 'info');
}

function completeTask(taskId) {
  state.tasks = state.tasks.map((task) => {
    if (task.id !== taskId) {
      return task;
    }

    return {
      ...task,
      status: 'completed',
      completedAt: new Date().toISOString(),
    };
  });

  updateTasks();
  saveTasks();
  showNotification('Task completed successfully', 'success');
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
}

function loadTasks() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function updateTasks() {
  renderTasks();
}

function renderTasks() {
  const filteredTasks = sortTasks(filterTasks(searchTasks()));
  const pendingTasks = filteredTasks.filter((task) => task.status === 'pending');
  const completedTasks = filteredTasks.filter((task) => task.status === 'completed');

  elements.pendingTasks.innerHTML = pendingTasks.length
    ? pendingTasks.map((task) => renderTaskCard(task)).join('')
    : renderEmptyState('No pending tasks match your current filters.');

  elements.completedTasks.innerHTML = completedTasks.length
    ? completedTasks.map((task) => renderTaskCard(task)).join('')
    : renderEmptyState('No completed tasks yet. Finish one to see it here.');

  bindTaskCardEvents();
  updateDashboard();
}

function searchTasks(searchTerm = state.searchTerm) {
  state.searchTerm = searchTerm.trim().toLowerCase();
  return state.tasks.filter((task) => {
    const searchableText = `${task.title} ${task.description}`.toLowerCase();
    return searchableText.includes(state.searchTerm);
  });
}

function filterTasks(tasksOrFilter = state.filterValue) {
  if (Array.isArray(tasksOrFilter)) {
    return applyActiveFilter(tasksOrFilter, state.filterValue);
  }

  state.filterValue = tasksOrFilter;
  return applyActiveFilter(state.tasks, state.filterValue);
}

function sortTasks(tasksOrSort = state.sortValue) {
  if (Array.isArray(tasksOrSort)) {
    return applyActiveSort(tasksOrSort, state.sortValue);
  }

  state.sortValue = tasksOrSort;
  return applyActiveSort(state.tasks, state.sortValue);
}

function applyActiveFilter(tasks, filterValue) {
  return tasks.filter((task) => {
    if (filterValue === 'all') {
      return true;
    }

    if (filterValue === 'pending' || filterValue === 'completed') {
      return task.status === filterValue;
    }

    return task.priority === filterValue;
  });
}

function applyActiveSort(tasks, sortValue) {
  return [...tasks].sort((first, second) => {
    if (sortValue === 'oldest') {
      return new Date(first.createdAt) - new Date(second.createdAt);
    }

    if (sortValue === 'dueDate') {
      return compareDueDate(first, second);
    }

    if (sortValue === 'priority') {
      return PRIORITY_WEIGHT[second.priority] - PRIORITY_WEIGHT[first.priority] || new Date(second.createdAt) - new Date(first.createdAt);
    }

    return new Date(second.createdAt) - new Date(first.createdAt);
  });
}

function compareDueDate(first, second) {
  const firstDate = buildComparableDate(first);
  const secondDate = buildComparableDate(second);
  return firstDate - secondDate;
}

function buildComparableDate(task) {
  if (!task.dueDate) {
    return Number.POSITIVE_INFINITY;
  }

  const dueTime = task.dueTime || '23:59';
  return new Date(`${task.dueDate}T${dueTime}`).getTime();
}

function renderTaskCard(task) {
  const priorityClass = `priority-${task.priority.toLowerCase()}`;
  const statusClass = task.status === 'completed' ? 'status-completed' : 'status-pending';
  const dueLabel = task.dueDate ? formatDate(task.dueDate) : 'No due date';
  const dueTime = task.dueTime ? formatTime(task.dueTime) : 'No due time';
  const completedAt = task.completedAt ? formatDateTime(task.completedAt) : null;

  return `
    <article class="task-card" data-task-id="${task.id}" data-status="${task.status}" style="--priority-color: var(--${task.priority.toLowerCase()});">
      <div class="task-header">
        <div>
          <h3 class="task-title">${escapeHtml(task.title)}</h3>
          ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : '<p class="task-description">No description provided.</p>'}
        </div>
        <div class="task-badges">
          <span class="badge ${priorityClass}">${task.priority} Priority</span>
          <span class="badge ${statusClass}">${task.status === 'completed' ? 'Completed' : 'Pending'}</span>
        </div>
      </div>

      <div class="task-meta">
        <div class="task-dates">
          <span><strong>Created:</strong> ${formatDateTime(task.createdAt)}</span>
          <span><strong>Due Date:</strong> ${dueLabel}</span>
          <span><strong>Due Time:</strong> ${dueTime}</span>
          ${completedAt ? `<span><strong>Completed On:</strong> ${completedAt}</span>` : ''}
        </div>
        <span class="task-status"><strong>Status:</strong> ${task.status === 'completed' ? 'Completed' : 'Pending'}</span>
      </div>

      <div class="task-actions">
        ${task.status === 'pending' ? `<button class="task-action complete" type="button" data-action="complete" data-task-id="${task.id}">Complete</button>` : ''}
        <button class="task-action edit" type="button" data-action="edit" data-task-id="${task.id}">Edit</button>
        <button class="task-action delete" type="button" data-action="delete" data-task-id="${task.id}">Delete</button>
      </div>
    </article>
  `;
}

function renderEmptyState(message) {
  return `
    <div class="empty-state">
      <svg viewBox="0 0 320 220" role="img" aria-label="Empty state illustration" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="g1" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stop-color="#60a5fa" />
            <stop offset="100%" stop-color="#22c55e" />
          </linearGradient>
        </defs>
        <rect x="56" y="28" width="208" height="164" rx="28" fill="rgba(148,163,184,0.16)" />
        <rect x="80" y="54" width="160" height="20" rx="10" fill="url(#g1)" opacity="0.95" />
        <rect x="80" y="88" width="116" height="14" rx="7" fill="rgba(148,163,184,0.38)" />
        <rect x="80" y="114" width="132" height="14" rx="7" fill="rgba(148,163,184,0.28)" />
        <rect x="80" y="140" width="92" height="14" rx="7" fill="rgba(148,163,184,0.2)" />
        <circle cx="230" cy="132" r="30" fill="rgba(37,99,235,0.18)" />
        <path d="M220 132l7 7 14-16" fill="none" stroke="#22c55e" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function bindTaskCardEvents() {
  document.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', handleTaskAction);
  });
}

function handleTaskAction(event) {
  const { action, taskId } = event.currentTarget.dataset;

  if (action === 'complete') {
    completeTask(taskId);
    return;
  }

  if (action === 'edit') {
    openEditModal(taskId);
    return;
  }

  if (action === 'delete') {
    deleteTask(taskId);
  }
}

function openEditModal(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) {
    return;
  }

  state.editingTaskId = taskId;
  elements.editTaskId.value = task.id;
  elements.editTaskTitle.value = task.title;
  elements.editTaskDescription.value = task.description || '';
  elements.editTaskDueDate.value = task.dueDate || '';
  elements.editTaskPriority.value = task.priority;
  elements.editFormError.textContent = '';
  elements.editModal.classList.add('is-open');
  elements.editModal.setAttribute('aria-hidden', 'false');
  elements.editTaskTitle.focus();
}

function closeEditModal() {
  state.editingTaskId = null;
  elements.editForm.reset();
  elements.editModal.classList.remove('is-open');
  elements.editModal.setAttribute('aria-hidden', 'true');
  elements.editFormError.textContent = '';
}

function handleEditSubmit(event) {
  event.preventDefault();
  const taskId = elements.editTaskId.value;
  const title = elements.editTaskTitle.value.trim();
  const description = elements.editTaskDescription.value.trim();
  const dueDate = elements.editTaskDueDate.value;
  const priority = elements.editTaskPriority.value;

  if (!validateTaskTitle(title, elements.editFormError)) {
    return;
  }

  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) {
    showNotification('Task could not be updated', 'error');
    return;
  }

  editTask({
    id: taskId,
    title,
    description,
    dueDate,
    dueTime: task.dueTime,
    priority,
  });
}

function validateTaskTitle(title, errorElement) {
  if (!title) {
    errorElement.textContent = 'Task title cannot be empty.';
    return false;
  }

  errorElement.textContent = '';
  return true;
}

function clearFields() {
  state.editingTaskId = null;
  elements.taskForm.reset();
  elements.taskPriority.value = 'Medium';
  elements.taskTitle.focus();
  elements.formError.textContent = '';
}

function updateDashboard() {
  const total = state.tasks.length;
  const pending = state.tasks.filter((task) => task.status === 'pending').length;
  const completed = state.tasks.filter((task) => task.status === 'completed').length;
  const completionRate = total ? Math.round((completed / total) * 100) : 0;

  elements.totalCount.textContent = String(total);
  elements.pendingCount.textContent = String(pending);
  elements.completedCount.textContent = String(completed);
  elements.completionRate.textContent = `${completionRate}%`;
  elements.pendingSectionCount.textContent = String(pending);
  elements.completedSectionCount.textContent = String(completed);
  elements.progressBar.style.width = `${completionRate}%`;
  elements.progressLabel.textContent = `${completed} of ${total} complete`;
}

function showNotification(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  elements.toastContainer.appendChild(toast);

  const timer = window.setTimeout(() => {
    toast.remove();
    state.toastTimers.delete(timer);
  }, 2600);

  state.toastTimers.add(timer);
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
  const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', nextTheme);
  elements.themeToggle.setAttribute('aria-pressed', String(nextTheme === 'dark'));
  localStorage.setItem(THEME_KEY, nextTheme);
}

function applySavedTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  const preferredTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const theme = savedTheme || preferredTheme;
  document.documentElement.setAttribute('data-theme', theme);
  elements.themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
}

function exportTasks() {
  const blob = new Blob([JSON.stringify(state.tasks, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `todoflow-tasks-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  showNotification('Tasks exported successfully', 'success');
}

function importTasks(event) {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if (!Array.isArray(imported)) {
        throw new Error('Invalid format');
      }

      const confirmed = window.confirm('Import will replace all existing tasks. Continue?');
      if (!confirmed) {
        return;
      }

      state.tasks = imported
        .filter((task) => task && typeof task.title === 'string')
        .map((task) => ({
          id: task.id || crypto.randomUUID(),
          title: task.title.trim(),
          description: task.description || '',
          dueDate: task.dueDate || '',
          dueTime: task.dueTime || '',
          priority: ['High', 'Medium', 'Low'].includes(task.priority) ? task.priority : 'Medium',
          status: task.status === 'completed' ? 'completed' : 'pending',
          createdAt: task.createdAt || new Date().toISOString(),
          completedAt: task.completedAt || null,
        }))
        .filter((task) => task.title);

      updateTasks();
      saveTasks();
      showNotification('Tasks imported successfully', 'success');
    } catch {
      showNotification('Invalid JSON file selected', 'error');
    } finally {
      event.target.value = '';
    }
  };

  reader.readAsText(file);
}

function handleGlobalShortcuts(event) {
  if (event.key === 'Escape' && elements.editModal.classList.contains('is-open')) {
    closeEditModal();
  }
}

function handleModalBackdropClick(event) {
  if (event.target.hasAttribute('data-close-modal')) {
    closeEditModal();
  }
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00`));
}

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(`1970-01-01T${value}`));
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}