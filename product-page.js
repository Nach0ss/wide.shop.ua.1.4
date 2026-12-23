const products = window.WIDE_PRODUCTS;
const categories = window.WIDE_CATEGORIES;
const query = new URLSearchParams(window.location.search);
const product = products.find((item) => item.id === query.get('id'));
const formatPrice = (value) => `${new Intl.NumberFormat('uk-UA').format(value)} ₴`;
const photoUrl = (image,width,crop)=>Wide.photo(image,width,`&h=${width}&crop=${crop}`);
const icons = (root = document) => window.lucide?.createIcons({ attrs: { 'stroke-width': 1.8 }, root });

document.querySelector('.announcement-close').addEventListener('click', () => document.querySelector('.announcement').remove());

function updateShopping(){
  const {cart,favorites}=window.profileStore.getShopping();
  const count=Object.values(cart).reduce((sum,n)=>sum+n,0);
  for(const [id,n] of [['cart',count],['favorite',favorites.length]]) {
    const badge=document.querySelector('#'+id+'-count');
    badge.textContent=n;
    badge.hidden=!n;
  }
  const button=document.querySelector('#detail-favorite');
  if(button){
    const active=favorites.includes(product.id);
    button.classList.toggle('active',active);
    button.querySelector('span').textContent=active?'В обраному':'В обране';
  }
}
document.addEventListener('wide-shopping-change',updateShopping);
window.profileStore.watch(updateShopping);
document.addEventListener('wide-order',()=>{
  const toast=document.querySelector('#detail-toast');
  toast.textContent='Дякуємо! Демозамовлення оформлено.';
  toast.classList.add('visible');
  setTimeout(()=>toast.classList.remove('visible'),2200);
});
if (!product) {
  document.title = 'Товар не знайдено — WIDE';
  document.querySelector('#product-page-content').innerHTML = '<section class="detail-missing"><span>Товар не знайдено</span><a href="index.html#products">Повернутися до каталогу →</a></section>';
} else {
  window.profileStore.recordView(product.id);
  const categoryName = categories.find((item) => item.id === product.category)?.name ?? 'WIDE вибір';
  const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;
  const crops = ['entropy', 'center', 'edges', 'entropy'];
  const gallery = crops.map((crop, index) => ({ src: photoUrl(product.image, index ? 260 : 1100, crop), crop }));
  document.title = `${product.name} — WIDE`;
  document.querySelector('#detail-category').textContent = categoryName;
  document.querySelector('#spec-category').textContent = categoryName;
  document.querySelector('#spec-rating').textContent = `${product.rating} з 5 (${product.reviews} відгуків)`;
  document.querySelector('#spec-delivery').textContent = product.delivery;
  document.querySelector('#product-page-content').innerHTML = `
    <section class="detail-gallery-card" id="about-product" aria-label="Фотографії товару">
      <div class="detail-thumbnails">${gallery.map((photo, index) => `<button class="detail-thumbnail ${index === 0 ? 'active' : ''}" type="button" data-gallery-index="${index}" aria-label="Фото ${index + 1}" aria-pressed="${index === 0}"><img src="${photo.src}" alt="" /></button>`).join('')}</div>
      <div class="detail-main-photo"><span class="detail-product-badge ${discount ? 'discount' : ''}">${product.badge}</span><img id="detail-main-image" src="${gallery[0].src}" alt="${product.name}" /><button class="gallery-arrow gallery-prev" type="button" aria-label="Попереднє фото"><i data-lucide="chevron-left"></i></button><button class="gallery-arrow gallery-next" type="button" aria-label="Наступне фото"><i data-lucide="chevron-right"></i></button></div>
      <p class="gallery-caption">Фото товару · ${categoryName}</p>
    </section>
    <div class="detail-purchase-column">
      <section class="detail-title-card">
        <span class="detail-overline">${categoryName}</span><h1>${product.name}</h1>
        <div class="detail-meta"><span class="detail-stock"><i data-lucide="badge-check"></i> Є в наявності</span><span class="detail-stars"><i data-lucide="star"></i> ${product.rating}</span><a href="profile/index.html#reviews"><i data-lucide="message-square"></i> ${product.reviews} відгуків</a><span class="detail-code">Код: WIDE-${product.id.toUpperCase()}</span></div>
      </section>
      <section class="detail-buy-card">
        <div class="detail-price-row"><div><strong class="detail-current-price">${formatPrice(product.price)}</strong>${product.oldPrice ? `<span class="detail-old-price">${formatPrice(product.oldPrice)}</span>` : ''}</div>${discount ? `<span class="detail-sale-pill">−${discount}%</span>` : ''}</div>
        <button class="detail-buy-button" id="detail-add-cart" type="button"><i data-lucide="shopping-cart"></i> Додати в кошик</button>
        <button class="detail-installment-button" type="button" id="detail-installment">Оплатити частинами <span>до 6 платежів</span></button>
        <button class="detail-favorite-button" id="detail-favorite" type="button"><i data-lucide="heart"></i><span>В обране</span></button>
        <div class="detail-bonus"><i data-lucide="sparkles"></i><span><strong>Покупки з настроєм</strong><small>Накопичуй бонуси з кожною покупкою WIDE.</small></span></div>
        <div class="detail-delivery" id="delivery-info"><i data-lucide="truck"></i><span><strong>${product.delivery}</strong><small>Доставимо у відділення або до дверей</small></span></div>
        <div class="detail-payment"><i data-lucide="shield-check"></i> Оплата під час отримання</div>
      </section>
      <section class="detail-short-info"><h2>Чому варто обрати WIDE</h2><p>Зручне замовлення, зрозуміла доставка й підтримка на кожному етапі покупки.</p></section>
    </div>`;
  if (product.description) {
    const description=document.createElement('p');
    description.textContent=product.description;
    document.querySelector('.detail-title-card').append(description);
  }
  if(product.stock===0){
    document.querySelector('.detail-stock').textContent='Немає в наявності';
    document.querySelector('#detail-add-cart').disabled=true;
  }
  icons();
  updateShopping();

  let activeImage = 0;
  const showImage = (index) => {
    activeImage = (index + gallery.length) % gallery.length;
    document.querySelector('#detail-main-image').src = gallery[activeImage].src;
    document.querySelectorAll('.detail-thumbnail').forEach((button, itemIndex) => {
      button.classList.toggle('active', itemIndex === activeImage);
      button.setAttribute('aria-pressed', String(itemIndex === activeImage));
    });
  };
  document.querySelector('.detail-thumbnails').addEventListener('click', (event) => {
    const button = event.target.closest('[data-gallery-index]');
    if (button) showImage(Number(button.dataset.galleryIndex));
  });
  document.querySelector('.gallery-prev').addEventListener('click', () => showImage(activeImage - 1));
  document.querySelector('.gallery-next').addEventListener('click', () => showImage(activeImage + 1));
  document.querySelector('#detail-add-cart').addEventListener('click', () => {
    const {cart}=window.profileStore.getShopping();
    if((cart[product.id]||0)>=Math.min(product.stock??999,999)) return alert('Недостатньо товару на складі');
    cart[product.id] = (cart[product.id] || 0) + 1;
    window.profileStore.saveCart(cart);
    updateShopping();
    const toast = document.querySelector('#detail-toast');
    toast.textContent = 'Додано до кошика';
    toast.classList.add('visible');
    window.setTimeout(() => toast.classList.remove('visible'), 2200);
  });
  document.querySelector('#detail-favorite').addEventListener('click', (event) => {
    let {favorites}=window.profileStore.getShopping();
    const active = favorites.includes(product.id);
    favorites = active ? favorites.filter((id) => id !== product.id) : [...favorites, product.id];
    window.profileStore.saveFavorites(favorites);
    updateShopping();
    event.currentTarget.classList.toggle('active', !active);
    event.currentTarget.querySelector('span').textContent = active ? 'В обране' : 'В обраному';
  });
  document.querySelector('#detail-installment').addEventListener('click', () => {
    const toast = document.querySelector('#detail-toast');
    toast.textContent = 'Оплата частинами поки недоступна';
    toast.classList.add('visible');
    window.setTimeout(() => toast.classList.remove('visible'), 2600);
  });
}
document.querySelector('#favorites-button').onclick=()=>location.href=Wide.profileURL('#favorites');
const searchInput=document.querySelector('#search-input');
const clear=document.querySelector('#search-clear');
for(const prefix of ['','mobile-']){
  const field=document.querySelector('#'+prefix+'search-input');
  document.querySelector('#'+prefix+'search-form').onsubmit=e=>{
    e.preventDefault();location.href='index.html?q='+encodeURIComponent(field.value.trim())+'#products';
  };
}
searchInput.oninput=()=>clear.hidden=!searchInput.value;
clear.onclick=()=>{searchInput.value='';clear.hidden=true;searchInput.focus();};
const trigger=document.querySelector('#catalog-trigger');
const popover=document.querySelector('#catalog-popover');
for(const c of [{id:'',name:'Усі товари'},...categories]){
  const link=document.createElement('a');
  link.textContent=c.name;
  link.href='index.html?category='+encodeURIComponent(c.id)+'#products';
  popover.append(link);
}
trigger.onclick=()=>{popover.hidden=!popover.hidden;trigger.setAttribute('aria-expanded',String(!popover.hidden));};
document.addEventListener('click',e=>{
  if(!popover.hidden&&!e.target.closest('.catalog-wrap')) trigger.click();
});
document.querySelector('#mobile-menu-button').onclick=()=>location.href='index.html#products';
document.querySelector('.detail-tabs a[href="#reviews"]').href=Wide.profileURL('#reviews');
