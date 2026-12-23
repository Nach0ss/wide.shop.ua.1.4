// Shared cart for the storefront, product pages and account.
window.wideCart = (() => {
  const root = new URL('.', document.currentScript.src);
  const store = window.profileStore;
  const products = window.WIDE_PRODUCTS;
  const byId = id => products.find(p => p.id === id);
  const money = n => n.toLocaleString('uk-UA') + ' ₴';
  const dialog = document.createElement('dialog');
  dialog.className = 'wide-cart';
  dialog.setAttribute('aria-labelledby','wc-title');
  dialog.innerHTML = `
    <div class="wc-head"><h2 id="wc-title">Кошик</h2>
      <button autofocus data-op="close" aria-label="Закрити кошик">×</button>
    </div>
    <div class="wc-scroll">
      <div class="wc-content"></div>
      <section class="wc-suggestions">
        <div class="wc-heading"><h3></h3><button data-op="more" aria-expanded="false">Дивитися ще →</button></div>
        <div class="wc-strip"></div>
      </section>
    </div>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const strip = find('.wc-strip');
  const scroller = find('.wc-scroll');
  let expanded = false;
  const formDialog=document.querySelector('#checkout-dialog');
  let checkout=()=>formDialog.showModal();
  if(formDialog){
    document.querySelector('#checkout-close').onclick=()=>formDialog.close();
    formDialog.onclick=e=>{if(e.target===formDialog) formDialog.close();};
    document.querySelector('#checkout-form').onsubmit=e=>{
      e.preventDefault();
      const {cart}=store.getShopping();
      if(!Object.keys(cart).length) return formDialog.close();
      if(Wide.live) {
        const submit=e.target.querySelector('button');
        submit.disabled=true;
        return Wide.checkout(cart,document.querySelector('#order-name').value+' · '+document.querySelector('#order-phone').value,document.querySelector('#order-city').value)
          .finally(()=>submit.disabled=false);
      }
      if(store.signedIn()){
        const profile=store.getProfile();
        profile.orders.unshift({
          number:profile.orders[0].number+1,date:new Date().toLocaleDateString('sv-SE'),
          status:'В обробці',items:cart,address:document.querySelector('#order-city').value,
          recipient:document.querySelector('#order-name').value
        });
        store.saveProfile(profile);
      }
      store.saveCart({});
      formDialog.close();
      e.target.reset();
      document.dispatchEvent(new Event('wide-shopping-change'));
      document.dispatchEvent(new Event('wide-order'));
    };
  }
  function link(p, width) {
    return `<a href="${root}product.html?id=${p.id}" target="_blank" rel="noopener">
      <img src="${Wide.photo(p.image,width)}" alt="" loading="lazy"><span>${p.name}</span></a>`;
  }
  function suggestions(cart,favorites) {
    const profile = store.getProfile();
    const recent = store.signedIn() && profile.history ? profile.viewed.map(byId).filter(p=>p && !cart[p.id]) : [];
    const items = [...new Set([...recent,...products.filter(p=>!cart[p.id])])];
    find('.wc-suggestions').hidden = !items.length;
    find('h3').textContent = expanded ? 'Усі пропозиції WIDE' :
      recent.length ? 'Останні переглянуті товари' : 'Популярне на WIDE';
    const more = find('[data-op="more"]');
    more.hidden = items.length <= Math.min(recent.length || 5,5);
    more.textContent = expanded ? 'Згорнути ↑' : 'Дивитися ще →';
    more.setAttribute('aria-expanded',String(expanded));
    strip.classList.toggle('wc-grid',expanded);
    const visible = expanded ? items : (recent.length ? recent : items).slice(0,5);
    strip.innerHTML = visible.map(p=>{
      const favorite = favorites.includes(p.id);
      return `<article data-id="${p.id}">
        ${link(p,420)}
        <button data-op="favorite" aria-pressed="${favorite}" aria-label="${favorite?'Прибрати з обраного':'В обране'} — ${p.name}">
          <svg viewBox="0 0 24 24"><path d="M20.5 5.5a5.6 5.6 0 0 0-8.5.7 5.6 5.6 0 0 0-8.5 7.3L12 22l8.5-8.5a5.7 5.7 0 0 0 0-8Z"/></svg>
        </button>
        <div class="wc-price"><strong>${money(p.price)}</strong>
          <button data-op="add" aria-label="Додати в кошик — ${p.name}">
            <svg viewBox="0 0 24 24"><path d="M2 3h3l4 13h10l3-9H7"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg>
          </button></div>
      </article>`;
    }).join('');
  }
  function render() {
    const {cart,favorites} = store.getShopping();
    const entries = Object.entries(cart);
    const total = entries.reduce((sum,[id,n])=>sum+byId(id).price*n,0);
    find('.wc-content').innerHTML = !entries.length ? `
      <div class="wc-empty"><img src="${root}assets/cart-empty.svg" alt="">
        <h3>Кошик порожній</h3><p>Але це ніколи не пізно виправити :)</p>
      </div>` : entries.map(([id,n])=>{
        const p=byId(id);
        return `<div class="wc-line" data-id="${id}">
          ${link(p,180)}
          <div class="wc-step"><button data-op="minus" aria-label="Зменшити кількість" ${n===1?'disabled':''}>−</button>
            ${n}<button data-op="add" aria-label="Збільшити кількість">+</button></div>
          <strong>${money(p.price*n)}</strong><button data-op="remove" aria-label="Видалити — ${p.name}">×</button>
        </div>`;
      }).join('') + `<div class="wc-summary"><button data-op="close">Продовжити покупки</button>
        <strong aria-live="polite">Разом ${money(total)}</strong><button data-op="checkout">Оформити замовлення</button></div>`;
    suggestions(cart,favorites);
  }
  function open() {
    expanded=false;
    render();
    dialog.showModal();
    scroller.scrollTop=strip.scrollLeft=0;
  }
  dialog.addEventListener('click',e=>{
    if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();
      return;
    }
    const button=e.target.closest('[data-op]');
    if(!button) return;
    const op=button.dataset.op;
    if(op==='close') return dialog.close();
    const {cart,favorites}=store.getShopping();
    if(op==='checkout'){
      if(!Object.keys(cart).length) return render();
      dialog.close();
      if(Wide.live && !Wide.account) return Wide.openLogin();
      return checkout();
    }
    if(op==='more'){
      expanded=!expanded;
      suggestions(cart,favorites);
      return;
    }
    const id=button.closest('[data-id]').dataset.id;
    const fromStrip=strip.contains(button);
    try {
      if(op==='favorite'){
        store.saveFavorites(favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id]);
      } else {
        if(op==='remove') delete cart[id];
        if(op==='minus' && cart[id]>1) cart[id]--;
        if(op==='add' && (cart[id]||0)>=Math.min(byId(id).stock??999,999)) return alert('Недостатньо товару на складі');
        if(op==='add') cart[id]=(cart[id]||0)+1;
        store.saveCart(cart);
      }
    } catch {
      window.alert('Не вдалося зберегти зміни в браузері.');
      return;
    }
    document.dispatchEvent(new Event('wide-shopping-change'));
    render();
    if(fromStrip && op==='add') scroller.scrollTop=0;
    const next=find(`[data-id="${id}"] [data-op="${op}"]:not(:disabled)`);
    (next || find('.wc-head button')).focus({preventScroll:true});
  });
  store.watch(()=>{if(dialog.open) render();});
  document.querySelector('#cart-button').addEventListener('click',open);
  return {open, onCheckout:handler=>checkout=handler};
})();
