const categories = window.WIDE_CATEGORIES;
const products = window.WIDE_PRODUCTS;

const quickCategoryIds = ['phones', 'computers', 'audio', 'home-tech', 'home', 'gaming'];
const heroSlides = [
  { image: 'assets/wide-holiday-ideas-banner.png', alt: 'Тисячі ідей подарунків на свята' },
  { image: 'assets/wide-installments-banner.png', alt: 'Купуйте частинами до 24 платежів' },
];

const iconCart = '<i data-lucide="shopping-cart" aria-hidden="true"></i>';
const iconHeart = '<i data-lucide="heart" aria-hidden="true"></i>';
const money = (value) => `${new Intl.NumberFormat('uk-UA').format(value)} ₴`;
const imageUrl = Wide.photo;
const renderIcons = (root = document) => window.lucide?.createIcons({ attrs: { 'stroke-width': 1.8 }, root });

const state = {
  category: 'all',
  query: '',
  favoritesOnly: false,
  showAll: false,
  slide: 0,
  ...window.profileStore.getShopping(),
};

const $ = (selector) => document.querySelector(selector);
const categoryNav = $('#category-nav');
const productGrid = $('#product-grid');
let toastTimer;

function saveState() {
  const store=window.profileStore;
  const old=store.getShopping();
  if(JSON.stringify(old.favorites)!==JSON.stringify(state.favorites)) store.saveFavorites(state.favorites);
  if(JSON.stringify(old.cart)!==JSON.stringify(state.cart)) store.saveCart(state.cart);
}
window.profileStore.watch(key=>{
  if(key==='wide-cart'||key==='wide-favorites'){
    Object.assign(state,window.profileStore.getShopping());
    renderProducts();
  }
});

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2400);
}

function renderCategories() {
  categoryNav.innerHTML = `<a class="category-link ${state.category === 'all' && !state.favoritesOnly ? 'active' : ''}" href="#products" data-category="all"><i class="category-icon" data-lucide="layout-grid" aria-hidden="true"></i><span>Усі товари</span><i class="category-arrow" data-lucide="chevron-right" aria-hidden="true"></i></a>` + categories.map((category) => `
    <a class="category-link ${state.category === category.id && !state.favoritesOnly ? 'active' : ''}" href="#products" data-category="${category.id}">
      <i class="category-icon" data-lucide="${category.icon}" aria-hidden="true"></i><span>${category.name}</span><i class="category-arrow" data-lucide="chevron-right" aria-hidden="true"></i>
    </a>`).join('');

  const catalogPopover = $('#catalog-popover');
  catalogPopover.innerHTML = `<a href="#products" data-category="all"><i class="category-emoji" data-lucide="layout-grid" aria-hidden="true"></i>Усі товари</a>` + categories.map((category) => `<a href="#products" data-category="${category.id}"><i class="category-emoji" data-lucide="${category.icon}" aria-hidden="true"></i>${category.name}</a>`).join('');
  $('#quick-categories').innerHTML = quickCategoryIds.filter(id=>categories.some(c=>c.id===id)).map((id) => {
    const category = categories.find((item) => item.id === id);
    return `<button class="quick-card" data-category="${category.id}"><span>${category.name}</span><i class="quick-card-icon" data-lucide="${category.icon}" aria-hidden="true"></i></button>`;
  }).join('');
  renderIcons(categoryNav);
  renderIcons(catalogPopover);
  renderIcons($('#quick-categories'));
}

function getVisibleProducts() {
  let list = products.filter((product) => {
    const matchesCategory = state.category === 'all' || product.category === state.category;
    const matchesQuery = `${product.name} ${categories.find((category) => category.id === product.category)?.name ?? ''}`.toLocaleLowerCase('uk').includes(state.query.toLocaleLowerCase('uk'));
    const matchesFavorite = !state.favoritesOnly || state.favorites.includes(product.id);
    return matchesCategory && matchesQuery && matchesFavorite;
  });

  const sorting = $('#sort-select').value;
  if (sorting === 'popular') list.sort((a,b) => b.reviews - a.reviews || b.rating - a.rating);
  if (sorting === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
  if (sorting === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
  if (sorting === 'rating') list = [...list].sort((a, b) => b.rating - a.rating);
  return list;
}

function productCard(product) {
  const favorite = state.favorites.includes(product.id);
  const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;
  return `<article class="product-card">
    <div class="product-image-wrap">
      <a class="product-image-link" data-product-link="${product.id}" href="product.html?id=${product.id}" target="_blank" rel="noopener" aria-label="Відкрити товар: ${product.name}"><img class="product-image" src="${imageUrl(product.image,720)}" alt="${product.name}" loading="lazy" /><span class="product-badge ${discount ? 'sale' : ''}">${discount ? 'Акція' : product.badge}</span></a>
      <button class="compare-button" data-compare="${product.id}" aria-label="Порівняти ${product.name}" title="Додати до порівняння"><i data-lucide="scale" aria-hidden="true"></i></button>
      <button class="favorite-button ${favorite ? 'active' : ''}" data-favorite="${product.id}" aria-label="${favorite ? 'Прибрати з обраного' : 'Додати в обране'}" aria-pressed="${favorite}">${iconHeart}</button>
    </div>
    <a class="product-title" data-product-link="${product.id}" href="product.html?id=${product.id}" target="_blank" rel="noopener">${product.name}</a>
    <div class="product-rating" aria-label="Рейтинг ${product.rating} з 5"><span class="rating-stars">${'<i data-lucide="star" aria-hidden="true"></i>'.repeat(5)}</span><span>${product.rating} · ${product.reviews} відгуків</span></div>
    <div class="product-prices"><strong class="product-price">${money(product.price)}</strong>${product.oldPrice ? `<span class="product-old-price">${money(product.oldPrice)}</span><span class="product-discount">−${discount}%</span>` : ''}</div>
    <div class="product-delivery"><i data-lucide="badge-check" aria-hidden="true"></i>${product.stock===0?'Немає в наявності':product.delivery}</div>
    <button class="product-buy" ${product.stock===0?'disabled title="Немає в наявності"':''} data-add="${product.id}" aria-label="Додати ${product.name} у кошик">${iconCart}</button>
  </article>`;
}

function renderRecent() {
  const store = window.profileStore;
  const profile = store.getProfile();
  const recent = profile.viewed.map(id=>products.find(p=>p.id===id)).filter(Boolean);
  const section = $('#recent');
  section.hidden = !store.signedIn() || !profile.history || !recent.length ||
    state.favoritesOnly || state.category!== 'all' || !!state.query;
  const grid = $('#recent-grid');
  if (section.hidden) { grid.replaceChildren(); return; }
  const toggle = $('#recent-toggle');
  const expanded = toggle.getAttribute('aria-expanded')==='true';
  toggle.hidden = recent.length<=4;
  toggle.textContent = expanded ? 'Згорнути ↑' : 'Дивитися ще →';
  grid.innerHTML = (expanded ? recent : recent.slice(0,4)).map(productCard).join('');
  renderIcons(grid);
}
$('#recent-toggle').onclick = event => {
  const btn = event.currentTarget;
  btn.setAttribute('aria-expanded', String(btn.getAttribute('aria-expanded')!=='true'));
  renderRecent();
};
window.profileStore.watch(key=>{
  if(!['wide-cart','wide-favorites'].includes(key)) renderRecent();
});

function renderProducts() {
  renderRecent();
  const list = getVisibleProducts();
  const visible = state.showAll ? list : list.slice(0, 8);
  productGrid.innerHTML = visible.map(productCard).join('');
  renderIcons(productGrid);
  $('#empty-state').hidden = list.length > 0;
  $('#load-more').hidden = list.length <= 8;
  $('#load-more').innerHTML = state.showAll ? 'Згорнути <span>↑</span>' : 'Показати ще <span>↓</span>';
  const heading = $('#products-heading');
  const eyebrow = $('#products-eyebrow');
  if (state.favoritesOnly) {
    heading.textContent = 'Твоє обране';
    eyebrow.textContent = 'Збережені знахідки';
  } else if (state.category !== 'all') {
    heading.textContent = categories.find((category) => category.id === state.category)?.name ?? 'Товари';
    eyebrow.textContent = 'Добірка WIDE';
  } else if (state.query) {
    heading.textContent = 'Результати пошуку';
    eyebrow.textContent = `За запитом «${state.query}»`;
  } else {
    heading.textContent = 'ТОП-товари';
    eyebrow.textContent = '';
  }
  eyebrow.hidden = !eyebrow.textContent;
  renderCounts();
}

function renderCounts() {
  const quantity = Object.values(state.cart).reduce((sum, count) => sum + count, 0);
  $('#cart-count').textContent = quantity;
  $('#cart-count').hidden = quantity === 0;
  $('#favorite-count').textContent = state.favorites.length;
  $('#favorite-count').hidden = state.favorites.length === 0;
}

function setCategory(categoryId) {
  state.category = categoryId;
  state.query = '';
  state.favoritesOnly = false;
  state.showAll = false;
  $('#search-input').value = '';
  $('#mobile-search-input').value = '';
  renderCategories();
  renderProducts();
  $('#products').scrollIntoView({ behavior: 'smooth', block: 'start' });
  closeMobileMenu();
  $('#catalog-popover').hidden = true;
  $('#catalog-trigger').setAttribute('aria-expanded', 'false');
}

function runSearch(query) {
  state.query = query.trim();
  state.category = 'all';
  state.favoritesOnly = false;
  state.showAll = false;
  $('#search-input').value = state.query;
  $('#mobile-search-input').value = state.query;
  renderCategories();
  renderProducts();
  $('#products').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function addToCart(id) {
  const limit=products.find(p=>p.id===id)?.stock??999;
  if((state.cart[id]||0)>=Math.min(limit,999)) return showToast('Недостатньо товару на складі');
  state.cart[id] = (state.cart[id] || 0) + 1;
  saveState();
  renderCart();
  const product = products.find((item) => item.id === id);
  showToast(`«${product.name}» додано в кошик`);
}

function renderCart() {
  renderCounts();
}
document.addEventListener('wide-shopping-change', () => {
  Object.assign(state, window.profileStore.getShopping());
  renderProducts();
});

function closeMobileMenu() {
  $('#sidebar').classList.remove('open');
  $('#mobile-menu-button').setAttribute('aria-expanded', 'false');
}

function renderHero() {
  $('#hero-track').style.transform = `translateX(-${state.slide * 50}%)`;
  $('#hero-pagination').innerHTML = heroSlides.map((_, index) => `<button class="hero-dot ${index === state.slide ? 'active' : ''}" data-slide="${index}" aria-label="Слайд ${index + 1}" aria-current="${index === state.slide ? 'true' : 'false'}"></button>`).join('');
  renderIcons($('#hero-pagination'));
}

function openProduct(id) {
  const product = products.find((item) => item.id === id);
  if (!product) return;
  const categoryName = categories.find((category) => category.id === product.category)?.name ?? 'WIDE вибір';
  $('#product-detail').innerHTML = `<div class="product-detail-layout"><div class="product-detail-image"><img src="${imageUrl(product.image, 900)}" alt="${product.name}" /></div><div class="product-detail-copy"><span class="section-eyebrow">${categoryName}</span><h2>${product.name}</h2><div class="detail-rating"><span class="rating-stars">${'<i data-lucide="star" aria-hidden="true"></i>'.repeat(5)}</span><span>${product.rating} · ${product.reviews} відгуків</span></div><strong class="detail-price">${money(product.price)}</strong>${product.oldPrice ? `<span class="detail-old-price">${money(product.oldPrice)}</span>` : ''}<p class="detail-note">Зручна знахідка для щоденного користування. Переглянь усі характеристики та обери те, що пасує саме тобі.</p><ul class="detail-points"><li>${product.delivery}</li><li>Оплата карткою або під час отримання</li><li>14 днів на обмін і повернення</li></ul><button class="checkout-button" data-detail-add="${product.id}">Додати в кошик <span>→</span></button></div></div>`;
  renderIcons($('#product-detail'));
  $('#product-dialog').showModal();
}

categoryNav.addEventListener('click', (event) => {
  const link = event.target.closest('[data-category]');
  if (link) {
    event.preventDefault();
    setCategory(link.dataset.category);
  }
});

$('#catalog-popover').addEventListener('click', (event) => {
  const link = event.target.closest('[data-category]');
  if (link) { event.preventDefault(); setCategory(link.dataset.category); }
});

$('#quick-categories').addEventListener('click', (event) => {
  const button = event.target.closest('[data-category]');
  if (button) setCategory(button.dataset.category);
});

$('#catalog').addEventListener('click', (event) => {
  const compare = event.target.closest('[data-compare]');
  if(compare) {
    const store = window.profileStore;
    if(!store.signedIn()) { location.href='profile/index.html#compare'; return; }
    const profile = store.getProfile();
    const id = compare.dataset.compare;
    const product = products.find(p=>p.id===id);
    const name = categories.find(c=>c.id===product.category).name;
    let list = profile.lists.find(l=>l.name===name);
    if(!list) { list={name,items:[]}; profile.lists.unshift(list); }
    if(!list.items.includes(id)) list.items.push(id);
    profile.lists = [list,...profile.lists.filter(l=>l!==list)];
    store.saveProfile(profile);
    if(Wide.live) {store.flush().then(()=>location.href=Wide.profileURL('#compare'));return;}
    window.open('profile/index.html#compare','_blank','noopener');
    return;
  }
  const favoriteButton = event.target.closest('[data-favorite]');
  if (favoriteButton) {
    const id = favoriteButton.dataset.favorite;
    state.favorites = state.favorites.includes(id) ? state.favorites.filter((item) => item !== id) : [...state.favorites, id];
    saveState();
    renderProducts();
    showToast(state.favorites.includes(id) ? 'Додано до обраного' : 'Прибрано з обраного');
    return;
  }
  const addButton = event.target.closest('[data-add]');
  if (addButton) { addToCart(addButton.dataset.add); return; }
  const card = event.target.closest('.product-card');
  if (card && !event.target.closest('[data-favorite]')) {
    const productId = event.target.closest('[data-product-link]')?.dataset.productLink || card.querySelector('[data-product-link]')?.dataset.productLink;
    if (productId) {
      event.preventDefault();
      window.open(`product.html?id=${encodeURIComponent(productId)}`, '_blank', 'noopener');
      if (!Wide.live && window.profileStore.recordView(productId)) renderRecent();
    }
  }
});

$('#product-detail').addEventListener('click', (event) => {
  const button = event.target.closest('[data-detail-add]');
  if (button) {
    const { detailAdd: id } = button.dataset;
    $('#product-dialog').close();
    addToCart(id);
  }
});
$('#product-close').addEventListener('click', () => $('#product-dialog').close());
$('#product-dialog').addEventListener('click', (event) => { if (event.target === $('#product-dialog')) $('#product-dialog').close(); });


function handleSearchForm(form, input) {
  form.addEventListener('submit', (event) => { event.preventDefault(); runSearch(input.value); });
}
handleSearchForm($('#search-form'), $('#search-input'));
handleSearchForm($('#mobile-search-form'), $('#mobile-search-input'));
$('#search-input').addEventListener('input', (event) => {
  $('#search-clear').hidden = !event.target.value;
  $('#mobile-search-input').value = event.target.value;
});
$('#mobile-search-input').addEventListener('input', (event) => { $('#search-input').value = event.target.value; });
$('#search-clear').addEventListener('click', () => { runSearch(''); $('#search-clear').hidden = true; });
$('#sort-select').addEventListener('change', renderProducts);
$('#sort-trigger').addEventListener('click', () => {
  const options = $('#sort-options');
  const isOpen = options.hidden;
  options.hidden = !isOpen;
  $('#sort-trigger').setAttribute('aria-expanded', String(isOpen));
  if (isOpen) options.querySelector(`[data-sort="${$('#sort-select').value}"]`)?.focus();
});
$('#sort-options').addEventListener('click', (event) => {
  const option = event.target.closest('[data-sort]');
  if (!option) return;
  const select = $('#sort-select');
  select.value = option.dataset.sort;
  $('#sort-current').textContent = option.textContent;
  $('#sort-options').querySelectorAll('[role="option"]').forEach((item) => item.setAttribute('aria-selected', String(item === option)));
  $('#sort-options').hidden = true;
  $('#sort-trigger').setAttribute('aria-expanded', 'false');
  select.dispatchEvent(new Event('change', { bubbles: true }));
  $('#sort-trigger').focus();
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.sort-menu-wrap')) {
    $('#sort-options').hidden = true;
    $('#sort-trigger').setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('#sort-options').hidden) {
    $('#sort-options').hidden = true;
    $('#sort-trigger').setAttribute('aria-expanded', 'false');
    $('#sort-trigger').focus();
  }
});
$('#load-more').addEventListener('click', () => { state.showAll = !state.showAll; renderProducts(); });
$('#reset-filters').addEventListener('click', () => { state.category = 'all'; state.query = ''; state.favoritesOnly = false; state.showAll = false; renderCategories(); renderProducts(); $('#search-input').value = ''; $('#mobile-search-input').value = ''; });
$('#all-categories').addEventListener('click', () => { state.category = 'all'; state.query = ''; state.favoritesOnly = false; state.showAll = false; $('#search-input').value = ''; $('#mobile-search-input').value = ''; renderCategories(); renderProducts(); $('#products').scrollIntoView({ behavior: 'smooth', block: 'start' }); });

$('#favorites-button').addEventListener('click', () => {
  state.favoritesOnly = !state.favoritesOnly;
  state.category = 'all';
  state.query = '';
  state.showAll = true;
  renderCategories();
  renderProducts();
  $('#products').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('#mobile-menu-button').addEventListener('click', () => {
  const isOpen = $('#sidebar').classList.toggle('open');
  $('#mobile-menu-button').setAttribute('aria-expanded', String(isOpen));
});

$('#catalog-trigger').addEventListener('click', () => {
  const popover = $('#catalog-popover');
  const isOpen = popover.hidden;
  popover.hidden = !isOpen;
  $('#catalog-trigger').setAttribute('aria-expanded', String(isOpen));
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.catalog-wrap')) {
    $('#catalog-popover').hidden = true;
    $('#catalog-trigger').setAttribute('aria-expanded', 'false');
  }
});

$('#hero-prev').addEventListener('click', () => { state.slide = (state.slide + heroSlides.length - 1) % heroSlides.length; renderHero(); });
$('#hero-next').addEventListener('click', () => { state.slide = (state.slide + 1) % heroSlides.length; renderHero(); });
$('#hero-pagination').addEventListener('click', (event) => {
  const button = event.target.closest('[data-slide]');
  if (button) { state.slide = Number(button.dataset.slide); renderHero(); }
});
window.setInterval(() => { state.slide = (state.slide + 1) % heroSlides.length; renderHero(); }, 5000);



document.addEventListener('wide-order',()=>showToast('Дякуємо! Демозамовлення оформлено.'));

$('#newsletter-form').addEventListener('submit', (event) => { event.preventDefault(); event.target.reset(); showToast('Дякуємо за підписку на новини WIDE!'); });
$('.announcement-close').addEventListener('click', () => { $('.announcement').remove(); });

renderCategories();
renderProducts();
renderCart();
renderHero();
renderIcons();
const requested=new URLSearchParams(location.search);
if(requested.has('q')) runSearch(requested.get('q'));
else if(categories.some(c=>c.id===requested.get('category'))) setCategory(requested.get('category'));
