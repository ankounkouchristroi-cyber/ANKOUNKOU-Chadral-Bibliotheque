'use strict';

const STORAGE_KEY = 'books_v1';
const THEME_KEY = 'theme_v1';

const GENRE_LABELS = {
  roman: 'Roman',
  science: 'Science',
  histoire: 'Histoire',
  bd: 'BD',
  poesie: 'Poesie',
  autre: 'Autre',
};

const STATUS_LABELS = {
  toRead: 'A lire',
  reading: 'En cours',
  read: 'Lu',
};

let books = [];
let currentSearch = '';
let currentFilterStatus = 'all';
let currentFilterGenre = 'all';
let currentSort = 'createdAt';
let editingId = null;

const $ = (id) => document.getElementById(id);

const form = $('bookForm');
const bookIdInput = $('bookId');
const titleInput = $('title');
const authorInput = $('author');
const genreInput = $('genre');
const pagesInput = $('pages');
const statusInput = $('status');
const submitBtn = $('submitBtn');
const cancelBtn = $('cancelBtn');
const searchInput = $('searchInput');
const filterStatus = $('filterStatus');
const filterGenre = $('filterGenre');
const sortSelect = $('sortSelect');
const bookList = $('bookList');
const emptyState = $('emptyState');
const chartEl = $('chart');
const themeBtn = $('themeBtn');
const exportBtn = $('exportBtn');
const importInput = $('importInput');

const statTotal = $('statTotal');
const statRead = $('statRead');
const statReading = $('statReading');
const statPages = $('statPages');

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function debounce(fn, delay = 200) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function loadBooks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(b => b && typeof b.id === 'string' && typeof b.title === 'string');
  } catch (e) {
    return [];
  }
}

function saveBooks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
  } catch (e) {}
}

function setError(field, message) {
  const el = $(field + 'Error');
  const input = $(field);
  if (!el || !input) return;
  el.textContent = message || '';
  input.classList.toggle('invalid', Boolean(message));
}

function validateTitle(silent = false) {
  const value = titleInput.value.trim();
  if (value.length < 2) {
    if (!silent) setError('title', 'Le titre doit contenir au moins 2 caracteres.');
    return false;
  }
  setError('title', '');
  return true;
}

function validateAuthor(silent = false) {
  const value = authorInput.value.trim();
  if (value.length < 2) {
    if (!silent) setError('author', "L'auteur doit contenir au moins 2 caracteres.");
    return false;
  }
  setError('author', '');
  return true;
}

function validatePages(silent = false) {
  const value = parseInt(pagesInput.value, 10);
  if (isNaN(value) || value < 1 || value > 5000) {
    if (!silent) setError('pages', 'Le nombre de pages doit etre entre 1 et 5000.');
    return false;
  }
  setError('pages', '');
  return true;
}

function validateAll() {
  return [validateTitle(), validateAuthor(), validatePages()].every(Boolean);
}

function resetForm() {
  form.reset();
  bookIdInput.value = '';
  editingId = null;
  submitBtn.textContent = 'Ajouter';
  cancelBtn.hidden = true;
  setError('title', '');
  setError('author', '');
  setError('pages', '');
}

function addBook() {
  if (!validateAll()) return;

  const newBook = {
    id: generateId(),
    title: titleInput.value.trim(),
    author: authorInput.value.trim(),
    genre: genreInput.value,
    pages: parseInt(pagesInput.value, 10),
    status: statusInput.value,
    createdAt: Date.now(),
  };

  books.push(newBook);
  saveBooks();
  renderAll();
  resetForm();
}

function updateBook(id) {
  if (!validateAll()) return;

  const book = books.find(b => b.id === id);
  if (!book) return;

  book.title = titleInput.value.trim();
  book.author = authorInput.value.trim();
  book.genre = genreInput.value;
  book.pages = parseInt(pagesInput.value, 10);
  book.status = statusInput.value;

  saveBooks();
  renderAll();
  resetForm();
}

function deleteBook(id) {
  if (!confirm('Supprimer ce livre ?')) return;
  books = books.filter(b => b.id !== id);
  saveBooks();
  renderAll();
}

function enterEditMode(book) {
  editingId = book.id;
  bookIdInput.value = book.id;
  titleInput.value = book.title;
  authorInput.value = book.author;
  genreInput.value = book.genre;
  pagesInput.value = book.pages;
  statusInput.value = book.status;
  submitBtn.textContent = 'Enregistrer';
  cancelBtn.hidden = false;
  titleInput.focus();
}

function getVisibleBooks() {
  let visible = books.slice();

  if (currentFilterStatus !== 'all') {
    visible = visible.filter(b => b.status === currentFilterStatus);
  }

  if (currentFilterGenre !== 'all') {
    visible = visible.filter(b => b.genre === currentFilterGenre);
  }

  if (currentSearch) {
    const q = currentSearch;
    visible = visible.filter(b =>
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q)
    );
  }

  visible.sort((a, b) => {
    if (currentSort === 'title') return a.title.localeCompare(b.title);
    if (currentSort === 'author') return a.author.localeCompare(b.author);
    if (currentSort === 'pages') return b.pages - a.pages;
    return b.createdAt - a.createdAt;
  });

  return visible;
}

function updateStats() {
  const total = books.length;
  const read = books.filter(b => b.status === 'read').length;
  const reading = books.filter(b => b.status === 'reading').length;
  const pages = books
    .filter(b => b.status === 'read')
    .reduce((sum, b) => sum + b.pages, 0);

  statTotal.textContent = total;
  statRead.textContent = read;
  statReading.textContent = reading;
  statPages.textContent = pages;
}

function renderChart() {
  const byGenre = {};
  books.forEach(b => {
    byGenre[b.genre] = (byGenre[b.genre] || 0) + 1;
  });

  const entries = Object.entries(byGenre).sort((a, b) => b[1] - a[1]);
  chartEl.innerHTML = '';

  if (entries.length === 0) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Aucun livre a afficher';
    chartEl.appendChild(p);
    return;
  }

  const max = entries[0][1];

  entries.forEach(([genre, count]) => {
    const bar = document.createElement('div');
    bar.className = 'chart-bar';

    const label = document.createElement('span');
    label.className = 'bar-label';
    label.textContent = GENRE_LABELS[genre] || genre;
    bar.appendChild(label);

    const track = document.createElement('div');
    track.className = 'bar-track';

    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    fill.style.width = `${(count / max) * 100}%`;
    track.appendChild(fill);
    bar.appendChild(track);

    const value = document.createElement('span');
    value.className = 'bar-value';
    value.textContent = count;
    bar.appendChild(value);

    chartEl.appendChild(bar);
  });
}

function buildBookElement(book) {
  const li = document.createElement('li');
  li.className = `book-item status-${book.status}`;

  const content = document.createElement('div');
  content.className = 'book-content';

  const title = document.createElement('div');
  title.className = 'book-title';
  title.textContent = book.title;
  content.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'book-meta';

  const author = document.createElement('span');
  author.textContent = `Par ${book.author}`;
  meta.appendChild(author);

  const pages = document.createElement('span');
  pages.textContent = `${book.pages} pages`;
  meta.appendChild(pages);

  const genre = document.createElement('span');
  genre.textContent = GENRE_LABELS[book.genre] || book.genre;
  meta.appendChild(genre);

  const statusBadge = document.createElement('span');
  statusBadge.className = `book-status-badge ${book.status}`;
  statusBadge.textContent = STATUS_LABELS[book.status] || book.status;
  meta.appendChild(statusBadge);

  content.appendChild(meta);
  li.appendChild(content);

  const actions = document.createElement('div');
  actions.className = 'book-actions';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.textContent = 'Modifier';
  editBtn.addEventListener('click', () => enterEditMode(book));

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'danger';
  deleteBtn.textContent = 'Supprimer';
  deleteBtn.addEventListener('click', () => deleteBook(book.id));

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);
  li.appendChild(actions);

  return li;
}

function renderBooks() {
  const visible = getVisibleBooks();
  bookList.innerHTML = '';

  if (visible.length === 0) {
    emptyState.hidden = false;
    emptyState.textContent = currentSearch || currentFilterStatus !== 'all' || currentFilterGenre !== 'all'
      ? 'Aucun resultat'
      : 'Aucun livre';
  } else {
    emptyState.hidden = true;
  }

  const fragment = document.createDocumentFragment();
  visible.forEach(b => fragment.appendChild(buildBookElement(b)));
  bookList.appendChild(fragment);
}

function renderAll() {
  updateStats();
  renderChart();
  renderBooks();
}

function exportBooks() {
  if (books.length === 0) {
    alert('Aucun livre a exporter.');
    return;
  }
  const data = JSON.stringify(books, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bibliotheque_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importBooks(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!Array.isArray(parsed)) {
        alert('Le fichier doit contenir un tableau de livres.');
        return;
      }
      const valid = parsed.filter(b =>
        b && typeof b.title === 'string' && typeof b.author === 'string'
      ).map(b => ({
        id: b.id || generateId(),
        title: b.title,
        author: b.author,
        genre: b.genre || 'autre',
        pages: typeof b.pages === 'number' ? b.pages : 1,
        status: b.status || 'toRead',
        createdAt: typeof b.createdAt === 'number' ? b.createdAt : Date.now(),
      }));

      if (valid.length === 0) {
        alert('Aucun livre valide.');
        return;
      }

      const existingIds = new Set(books.map(b => b.id));
      const newBooks = valid.filter(b => !existingIds.has(b.id));
      books = [...books, ...newBooks];
      saveBooks();
      renderAll();
      alert(`${newBooks.length} livre(s) importe(s).`);
    } catch (err) {
      alert('Fichier JSON invalide.');
    }
  };
  reader.readAsText(file);
}

function toggleTheme() {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (editingId) {
    updateBook(editingId);
  } else {
    addBook();
  }
});

cancelBtn.addEventListener('click', resetForm);

titleInput.addEventListener('input', () => validateTitle(true));
titleInput.addEventListener('blur', () => validateTitle());
authorInput.addEventListener('input', () => validateAuthor(true));
authorInput.addEventListener('blur', () => validateAuthor());
pagesInput.addEventListener('input', () => validatePages(true));
pagesInput.addEventListener('blur', () => validatePages());

searchInput.addEventListener('input', debounce(() => {
  currentSearch = searchInput.value.trim().toLowerCase();
  renderBooks();
}, 150));

filterStatus.addEventListener('change', () => {
  currentFilterStatus = filterStatus.value;
  renderBooks();
});

filterGenre.addEventListener('change', () => {
  currentFilterGenre = filterGenre.value;
  renderBooks();
});

sortSelect.addEventListener('change', () => {
  currentSort = sortSelect.value;
  renderBooks();
});

themeBtn.addEventListener('click', toggleTheme);
exportBtn.addEventListener('click', exportBooks);

importInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    importBooks(file);
    importInput.value = '';
  }
});

function init() {
  books = loadBooks();
  if (localStorage.getItem(THEME_KEY) === 'dark') {
    document.body.classList.add('dark');
  }
  renderAll();
}

init();