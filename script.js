const STORAGE_KEY = 'taskflow-tasks-v1';

const taskList = document.getElementById('taskList');
const emptyState = document.getElementById('emptyState');
const modal = document.getElementById('taskModal');
const taskForm = document.getElementById('taskForm');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');
const toast = document.getElementById('toast');

let tasks = loadTasks();
let currentFilter = 'all';
let editingId = null;
let toastTimer;

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function makeId() {
  return (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function formatDate(dateString) {
  if (!dateString) return 'Sem prazo definido';
  const [year, month, day] = dateString.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR').format(new Date(year, month - 1, day));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

function openModal(task = null) {
  editingId = task ? task.id : null;
  taskForm.reset();
  document.getElementById('modalTitle').textContent = task ? 'Editar tarefa' : 'Nova tarefa';
  document.getElementById('saveBtn').textContent = task ? 'Salvar alterações' : 'Salvar tarefa';
  if (task) {
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDescription').value = task.description || '';
    document.getElementById('taskDate').value = task.date || '';
    document.getElementById('taskPriority').value = task.priority || 'medium';
  } else {
    document.getElementById('taskPriority').value = 'medium';
  }
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  document.getElementById('taskTitle').focus();
}

function closeModal() {
  modal.hidden = true;
  document.body.style.overflow = '';
  editingId = null;
}

function updateStats() {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;
  const pending = total - completed;
  const progress = total ? Math.round((completed / total) * 100) : 0;

  document.getElementById('totalStat').textContent = total;
  document.getElementById('pendingStat').textContent = pending;
  document.getElementById('completedStat').textContent = completed;
  document.getElementById('progressStat').textContent = `${progress}%`;
  document.getElementById('progressFill').style.width = `${progress}%`;
  document.getElementById('allCount').textContent = total;
  document.getElementById('pendingCount').textContent = pending;
  document.getElementById('completedCount').textContent = completed;
}

function getVisibleTasks() {
  const term = searchInput.value.trim().toLocaleLowerCase('pt-BR');
  let visible = tasks.filter(task => {
    const matchesFilter = currentFilter === 'all'
      || (currentFilter === 'pending' && !task.completed)
      || (currentFilter === 'completed' && task.completed);
    const matchesSearch = `${task.title} ${task.description || ''}`.toLocaleLowerCase('pt-BR').includes(term);
    return matchesFilter && matchesSearch;
  });

  const priorityOrder = { high: 0, medium: 1, low: 2 };
  if (sortSelect.value === 'due') {
    visible.sort((a, b) => (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31'));
  } else if (sortSelect.value === 'priority') {
    visible.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  } else {
    visible.sort((a, b) => b.createdAt - a.createdAt);
  }
  return visible;
}

function renderTasks() {
  updateStats();
  const visible = getVisibleTasks();
  taskList.innerHTML = '';

  visible.forEach(task => {
    const row = document.createElement('article');
    row.className = `task-row${task.completed ? ' is-completed' : ''}`;
    const priorityNames = { high: 'Alta', medium: 'Média', low: 'Baixa' };
    row.innerHTML = `
      <input class="check-task" type="checkbox" aria-label="Marcar ${escapeHTML(task.title)} como concluída" ${task.completed ? 'checked' : ''}>
      <div class="task-info">
        <p class="task-title">${escapeHTML(task.title)}</p>
        ${task.description ? `<p class="task-description">${escapeHTML(task.description)}</p>` : ''}
        <div class="task-meta">
          <span class="due-date">▣ ${escapeHTML(formatDate(task.date))}</span>
          <span class="priority ${task.priority}">${priorityNames[task.priority] || 'Média'} prioridade</span>
        </div>
      </div>
      <div class="task-actions">
        <button class="icon-button edit" type="button" aria-label="Editar tarefa" title="Editar">✎</button>
        <button class="icon-button delete" type="button" aria-label="Excluir tarefa" title="Excluir">⌫</button>
      </div>
    `;

    row.querySelector('.check-task').addEventListener('change', event => {
      task.completed = event.target.checked;
      saveTasks();
      renderTasks();
      showToast(task.completed ? 'Tarefa concluída! 🎉' : 'Tarefa voltou para pendentes.');
    });
    row.querySelector('.edit').addEventListener('click', () => openModal(task));
    row.querySelector('.delete').addEventListener('click', () => {
      if (confirm(`Deseja excluir a tarefa "${task.title}"?`)) {
        tasks = tasks.filter(item => item.id !== task.id);
        saveTasks();
        renderTasks();
        showToast('Tarefa excluída.');
      }
    });
    taskList.appendChild(row);
  });

  emptyState.classList.toggle('visible', visible.length === 0);
  taskList.style.display = visible.length === 0 ? 'none' : 'grid';
}

taskForm.addEventListener('submit', event => {
  event.preventDefault();
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) {
    document.getElementById('taskTitle').focus();
    return;
  }

  const taskData = {
    title,
    description: document.getElementById('taskDescription').value.trim(),
    date: document.getElementById('taskDate').value,
    priority: document.getElementById('taskPriority').value
  };

  if (editingId) {
    const task = tasks.find(item => item.id === editingId);
    if (task) Object.assign(task, taskData);
    showToast('Tarefa atualizada com sucesso!');
  } else {
    tasks.push({
      id: makeId(),
      ...taskData,
      completed: false,
      createdAt: Date.now()
    });
    showToast('Nova tarefa adicionada!');
  }

  saveTasks();
  closeModal();
  renderTasks();
});

document.getElementById('openModalBtn').addEventListener('click', () => openModal());
document.getElementById('emptyAddBtn').addEventListener('click', () => openModal());
document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('cancelBtn').addEventListener('click', closeModal);
modal.addEventListener('click', event => {
  if (event.target === modal) closeModal();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !modal.hidden) closeModal();
});

document.querySelectorAll('.nav-item').forEach(button => {
  button.addEventListener('click', () => {
    currentFilter = button.dataset.filter;
    document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active', item === button));
    renderTasks();
  });
});

searchInput.addEventListener('input', renderTasks);
sortSelect.addEventListener('change', renderTasks);

const today = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long', day: 'numeric', month: 'long'
}).format(new Date());
document.getElementById('todayLabel').textContent = today.toLocaleUpperCase('pt-BR');

renderTasks();
