const API_URL = "https://dummyjson.com/products?limit=0";
const STORAGE_KEY = "product-manager-favorites";

const elements = {
  search: document.querySelector("#search"),
  category: document.querySelector("#category"),
  sort: document.querySelector("#sort"),
  favoritesNav: document.querySelector("#favorites-nav"),
  favoriteCount: document.querySelector("#favorite-count"),
  title: document.querySelector("#results-title"),
  count: document.querySelector("#results-count"),
  status: document.querySelector("#status"),
  grid: document.querySelector("#product-grid")
};

const state = {
  products: [],
  favorites: [],
  favoritesOnly: false,
  loading: false,
  error: false
};

const heartIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.8 8.7c0 4.3-8.8 10-8.8 10s-8.8-5.7-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(saved)) {
      state.favorites = saved.filter(product => product && Number.isInteger(product.id));
    }
  } catch (error) {
    console.warn("Не удалось прочитать избранное", error);
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.favorites));
  } catch (error) {
    console.warn("Не удалось сохранить избранное", error);
  }
}

async function fetchProducts() {
  state.loading = true;
  state.error = false;
  render();
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    if (!Array.isArray(data.products)) throw new Error("Некорректный ответ API");
    state.products = data.products;
    populateCategories();
  } catch (error) {
    console.error("Ошибка загрузки товаров", error);
    state.error = true;
  } finally {
    state.loading = false;
    render();
  }
}

function categoryName(value) {
  return String(value || "").replace(/-/g, " ").replace(/^./, letter => letter.toUpperCase());
}

function populateCategories() {
  const selected = elements.category.value;
  const categories = [...new Set(state.products.map(product => product.category).filter(Boolean))].sort();
  elements.category.replaceChildren(new Option("Все категории", ""));
  categories.forEach(category => {
    elements.category.add(new Option(categoryName(category), category));
  });
  elements.category.value = categories.includes(selected) ? selected : "";
}

function isFavorite(id) {
  return Boolean(state.favorites.find(product => product.id === id));
}

function toggleFavorite(id) {
  const existing = state.favorites.find(product => product.id === id);
  if (existing) {
    state.favorites = state.favorites.filter(product => product.id !== id);
  } else {
    const product = state.products.find(item => item.id === id);
    if (!product) return;
    state.favorites.push(product);
  }
  saveFavorites();
  render();
  const nextButton = elements.grid.querySelector('[data-id="' + id + '"]');
  (nextButton || elements.favoritesNav).focus();
}

function getVisibleProducts() {
  const query = elements.search.value.trim().toLowerCase();
  const category = elements.category.value;
  const source = state.favoritesOnly ? state.favorites : state.products;
  const products = source.filter(product => {
    const matchesTitle = String(product.title || "").toLowerCase().includes(query);
    const matchesCategory = !category || product.category === category;
    return matchesTitle && matchesCategory;
  });
  if (elements.sort.value === "asc") products.sort((a, b) => a.price - b.price);
  if (elements.sort.value === "desc") products.sort((a, b) => b.price - a.price);
  return products;
}

function createCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";
  const imageArea = document.createElement("div");
  imageArea.className = "product-image";
  const placeholder = document.createElement("span");
  placeholder.className = "image-placeholder";
  placeholder.textContent = "Нет изображения";
  imageArea.append(placeholder);

  if (typeof product.thumbnail === "string" && product.thumbnail.startsWith("https://")) {
    const image = document.createElement("img");
    image.src = product.thumbnail;
    image.alt = "";
    image.loading = "lazy";
    image.addEventListener("load", () => { placeholder.hidden = true; });
    image.addEventListener("error", () => { image.remove(); });
    imageArea.append(image);
  }

  const heart = document.createElement("button");
  heart.type = "button";
  heart.className = "heart-button";
  heart.dataset.id = product.id;
  const favorite = isFavorite(product.id);
  heart.setAttribute("aria-pressed", String(favorite));
  heart.setAttribute("aria-label", (favorite ? "Удалить из избранного: " : "Добавить в избранное: ") + product.title);
  heart.innerHTML = heartIcon;
  imageArea.append(heart);

  const content = document.createElement("div");
  content.className = "card-content";
  const category = document.createElement("span");
  category.className = "category-tag";
  category.textContent = categoryName(product.category);
  const title = document.createElement("h3");
  title.className = "product-title";
  title.textContent = product.title;
  const price = document.createElement("p");
  price.className = "price";
  price.textContent = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(product.price);
  content.append(category, title, price);
  card.append(imageArea, content);
  return card;
}

function showStatus(message, retry = false) {
  elements.status.textContent = message;
  if (retry) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Повторить загрузку";
    button.addEventListener("click", fetchProducts);
    elements.status.append(document.createElement("br"), button);
  }
}

function render() {
  elements.favoriteCount.textContent = state.favorites.length;
  elements.favoritesNav.setAttribute("aria-pressed", String(state.favoritesOnly));
  elements.title.textContent = state.favoritesOnly ? "Избранные товары" : "Все товары";
  elements.grid.replaceChildren();
  elements.count.textContent = "";
  showStatus("");
  if (state.loading) {
    showStatus("Загружаем товары…");
    return;
  }
  if (state.error) {
    showStatus("Не удалось загрузить товары. Проверьте соединение с интернетом.", true);
    return;
  }
  const products = getVisibleProducts();
  elements.count.textContent = "Найдено: " + products.length;
  if (!products.length) {
    showStatus(state.favoritesOnly && !state.favorites.length
      ? "В избранном пока пусто. Добавьте товары с помощью сердечка."
      : "Товары не найдены. Попробуйте изменить поиск или категорию.");
    return;
  }
  elements.grid.append(...products.map(createCard));
}

elements.search.addEventListener("input", render);
elements.category.addEventListener("change", render);
elements.sort.addEventListener("change", render);
elements.favoritesNav.addEventListener("click", () => {
  state.favoritesOnly = !state.favoritesOnly;
  render();
});
elements.grid.addEventListener("click", event => {
  const button = event.target.closest(".heart-button");
  if (button) toggleFavorite(Number(button.dataset.id));
});

loadFavorites();
fetchProducts();
