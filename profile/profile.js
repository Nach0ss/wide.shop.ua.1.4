'use strict';
const $ = s => document.querySelector(s);
const store = window.profileStore;
const catalog = window.WIDE_PRODUCTS;
const categories = window.WIDE_CATEGORIES;
const item = id => catalog.find(p => p.id === id);
const category = id => categories.find(c => c.id === id)?.name || '';
const money = n => n.toLocaleString('uk-UA') + ' ₴';
const dateText = d => d ? new Date(d+'T12:00').toLocaleDateString('uk-UA',{day:'numeric',month:'long',year:'numeric'}) : '';
const today = () => new Date().toLocaleDateString('sv-SE');
const esc = text => String(text ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
const icons = () => window.lucide?.createIcons();
const panel = $('#panel');
const modal = $('#modal');
const side = $('#side');
let data, cart, favorites, signedIn;
let activeList = 0;
let timer;
function reload() {
  signedIn = store.signedIn();
  data = signedIn ? store.getProfile() : null;
  ({cart, favorites} = store.getShopping());
}
function notify(text) {
  clearTimeout(timer);
  $('#notice').textContent = text;
  timer = setTimeout(() => $('#notice').textContent = '', 3000);
}
const sections = {
  personal:['Особисті дані','user-round'],
  account:['Мій акаунт','badge-check'],
  contacts:['Контакти','contact-round'],
  addresses:['Адреси доставки','map-pin'],
  orders:['Мої замовлення','list-ordered'],
  cart:['Кошик','shopping-cart'],
  favorites:['Обране','heart'],
  compare:['Списки порівняння','scale'],
  viewed:['Переглянуті товари','eye'],
  reviews:['Відгуки','message-square-text'],
  settings:['Налаштування акаунту','settings'],
  catalog:['Каталог товарів','layout-grid']
};
function route() {
  const [key,params] = location.hash.slice(1).split('?');
  return {key:Object.hasOwn(sections,key) ? key : 'personal', params:new URLSearchParams(params)};
}
function go(hash) {
  if(location.hash === '#'+hash) navigate();
  else location.hash = hash;
}
const nameOf = p => esc((p.first+' '+p.last).trim()||'Покупець WIDE');
const phoneText = s => esc(s.replace(/^(\+38)(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5'));
const addressOf = a => esc(a.city+', '+a.address);
const quantity = items => Object.values(items).reduce((sum,n)=>sum+n,0);
const total = items => Object.entries(items).reduce((sum,[id,n])=>sum+(item(id)?.price||0)*n,0);
const action = (cmd,label,value='',style='link') => `<button type="button" class="${style}" data-cmd="${cmd}" data-value="${esc(value)}">${label}</button>`;
const removeBtn = (cmd,value) => action(cmd,'Видалити',value,'link danger');
function navigation() {
  for(const [id,n] of [['cart',quantity(cart)],['favorite',favorites.length]]) {
    const counter = $('#'+id+'-count');
    counter.textContent = n;
    counter.hidden = !n;
  }
  side.hidden = !signedIn;
  if(!signedIn) { side.innerHTML=''; return; }
  const current = route().key;
  const counts = {orders:data.notifications!==false?data.orders.filter(o=>o.status==='В обробці').length:0,cart:quantity(cart),favorites:favorites.length,compare:data.lists.length};
  const row = key => `<a href="#${key}" ${current===key?'aria-current="page"':''}>
    ${icon(sections[key][1])}${sections[key][0]}${counts[key]?`<small>${counts[key]}</small>`:''}</a>`;
  side.innerHTML = `
    <a class="promo" href="#account"><img src="../assets/wide-mark.png" alt=""><span>Мій акаунт WIDE<small>Профіль і дані для входу</small></span></a>
    <a class="promo orders" href="#orders">${icon('package')}<span>Мої замовлення<small>${data.orders.filter(o=>o.status==='В обробці').length} в обробці</small></span></a>
    <a class="identity" href="#personal"><b class="wide-avatar">${esc((data.first[0]||'W')+(data.last[0]||''))}</b><span>${nameOf(data)}<small>${esc(data.email)}</small></span></a>
    <div class="nav-group">${['personal','account','contacts','addresses'].map(row).join('')}</div>
    <div class="nav-group">${['orders','cart','favorites','compare','viewed','reviews'].map(row).join('')}</div>
    ${Wide.account && Wide.account.role!=='USER'?'<a href="../admin/index.html">'+icon('shield-check')+'Панель адміністратора</a>':''}
    <div class="nav-group">${row('settings')}${action('logout',icon('log-out')+'Вийти з акаунту')}</div>`;
}
function fold(title, preview, html, open=false) {
  return `<details class="fold" ${open?'open':''}><summary><span>${title}${preview?`<small>${preview}</small>`:''}</span>${icon('chevron-down')}</summary><div class="inside">${html}</div></details>`;
}
function input(key,label,value='',type='text',attrs='required') {
  return `<label>${label}<input name="${key}" type="${type}" value="${esc(value)}" maxlength="120" ${attrs}></label>`;
}
function select(key,label,choices,selected) {
  return `<label>${label}<select name="${key}" required>${choices.map(([v,t])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
}
const tick = (key,label,checked,value='on') => `<label class="tick"><input type="checkbox" name="${key}" value="${value}" ${checked?'checked':''}>${esc(label)}</label>`;
const phone = n => input('phone','Телефон (+380 і 9 цифр)',n,'tel','required autocomplete="tel" placeholder="+380000000000"');
function form(kind,fields,submit='Зберегти',index='') {
  return `<form data-form="${kind}" data-index="${index}"><div class="fields">${fields}</div>
    <div class="buttons"><button class="primary">${submit}</button>${action('cancel','Скасувати')}</div></form>`;
}
function collection(key) {
  const addresses = key==='addresses';
  return data[key].map((entry,i)=>`<div class="record">
    <span>${addresses ? addressOf(entry) : nameOf(entry)+' · '+phoneText(entry.phone)}${!i?' <small>За замовчуванням</small>':''}</span>
    <div class="buttons">${i?action('default','Зробити основним',key+':'+i):''}
    ${action('edit','Редагувати',key+':'+i)}${removeBtn('remove',key+':'+i)}</div></div>`).join('')+
    action('edit',addresses?'+ Додати адресу':'+ Додати отримувача',key,'outline');
}
function identity(){
  const m=Wide.account;
  if(!m) return '<p>Демоакаунт · WIDE ID доступний після реєстрації в Supabase.</p>';
  return `<div class="account-meta"><strong>WIDE ID ${esc(m.code)}</strong>${action('copy','Копіювати')}
    <span>Реєстрація · ${dateText(m.joined.slice(0,10))}</span><span>Роль · ${esc(m.role)}</span><span>Статус · Активний</span></div>`;
}
function connections() {
  if(Wide.live) return fold('Активні сесії','',(Wide.account.sessions||[]).map(s=>
    `<div class="record"><span>${esc(s.agent||'Браузер')}<small>${new Date(s.started).toLocaleString('uk-UA')}</small></span>${s.current?'Цей пристрій':''}</div>`).join('')+
    action('others','Завершити інші сесії'))+'<p class="note">Контакти для замовлень змінюються окремо від пошти входу.</p>';
  const buttons=['Google','Apple'].map(provider=>{
    const linked=data.connections.includes(provider);
    return `<button type="button" class="connection" data-cmd="connect" data-value="${provider}" aria-pressed="${linked}">
      ${icon(linked?'link-2':'unlink')}<span>${provider}<small>${linked?'Скасувати зв’язок':'Зв’язати з акаунтом'}</small></span></button>`;
  });
  return `<p class="note">Це демоакаунт WIDE. Використовуйте тестові дані. Дані й прив’язки акаунтів зберігаються у браузері без підключення до Google чи Apple.</p>
    <div class="buttons providers">${buttons.join('')}</div>`;
}
function personal(key) {
  const single = key!=='personal';
  const blocks = {
    account:()=>fold('Мій акаунт WIDE',nameOf(data)+'  '+phoneText(data.phone) ,
      identity()+form('account',input('first','Ім’я',data.first)+input('last','Прізвище',data.last)+phone(data.phone)),single),
    personal:()=>fold('Особисті дані',[esc(data.gender),dateText(data.birthday)].filter(Boolean).join('   '),
      form('personal',select('gender','Стать',['Не вказано','Чоловіча','Жіноча'].map(s=>[s,s]),data.gender)+
      input('birthday','Дата народження',data.birthday,'date',`min="1900-01-01" max="${today()}"`))),
    recipients:()=>fold('Мої отримувачі замовлень',data.recipients.length?nameOf(data.recipients[0]):'',collection('recipients')),
    contacts:()=>fold('Контакти',esc(data.email),form('contacts',input('email','Електронна пошта',data.email,'email')+phone(data.phone)),single),
    addresses:()=>fold('Адреси доставки',data.addresses.length?addressOf(data.addresses[0]):'',collection('addresses'),single),
    interests:()=>fold('Захоплення',data.interests.map(category).join(', '),form('interests',categories.map(c=>tick('interests',c.name,data.interests.includes(c.id),c.id)).join(''))),
    pets:()=>fold('Домашні тварини',esc(data.pets),form('pets',input('pets','Мої улюбленці',data.pets,'text','placeholder="Наприклад, кіт і пес"'))),
    settings:()=>fold('Додаткова інформація',data.paperless?'Не друкувати паперові чеки та гарантійні талони':'Друкувати паперові чеки та гарантійні талони',
      form('settings',tick('paperless','Лише електронні чеки й гарантійні талони',data.paperless)+tick('history','Зберігати історію переглядів',data.history)+tick('notifications','Сповіщення про замовлення в кабінеті',data.notifications!==false)+tick('privateReviews','Приховувати ім’я у відгуках',data.privateReviews!==false)),single)
  };
  return (single ? blocks[key]() : Object.values(blocks).map(fn=>fn()).join('')) +
    (['personal','settings','account'].includes(key)?connections()+action('logout','Вихід'):'');
}

const productLink = p => `<a class="product-ref" href="../product.html?id=${p.id}" target="_blank" rel="noopener" data-view="${p.id}">
  <img src="${Wide.photo(p.image,240)}" loading="lazy" alt="">${esc(p.name)}</a>`;
const empty = text => `<div class="empty">${text}<a class="outline" href="#catalog">Перейти до каталогу</a></div>`;
function rows(ids,mode) {
  return ids.map(item).filter(Boolean).map(p=>{
    const id=p.id;
    const fav=favorites.includes(id);
    const inCart=mode==='cart';
    return `<article class="record product-row">${productLink(p)}
      <div class="buttons">${inCart?`<div class="stepper">${action('minus','−',id)} ${cart[id]} ${action('add','+',id)}</div>`:''}
      <strong>${money(p.price*(inCart?cart[id]:1))}</strong></div>
      <div class="buttons">
        ${inCart?removeBtn('delete-cart',id):action('add','У кошик',id,'outline')}
        ${action('favorite',fav?'З обраного':'В обране',id)}
        ${!inCart?action('compare','Порівняти',id):''}
        ${mode==='viewed'?removeBtn('forget',id):''}
      </div></article>`;
  }).join('');
}
function orders() {
  return data.orders.map(o=>fold('№ '+o.number+' · '+o.status,dateText(o.date)+' · '+money(o.total??total(o.items)),
    `<p>${esc(o.recipient)} ${esc(o.address)}</p>${o.receipt?`<p>${esc(o.receipt)}</p>`:''}${Object.entries(o.items).map(([id,n])=>item(id)||o.snapshot?.[id]?`<div class="record">${item(id)?productLink({...item(id),...o.snapshot?.[id]}):esc(o.snapshot[id].name)}<strong>${n} × ${money(o.snapshot?.[id].price??item(id).price)}</strong>${action('review','Залишити відгук',id)}</div>`:'').join('')}
    <p><strong>Разом ${money(o.total??total(o.items))}</strong></p>
    <div class="buttons">${action('repeat','Повторити замовлення',o.number,'outline')}
    ${o.status==='В обробці'?action('cancel-order','Скасувати замовлення',o.number,'link danger'):''}</div>`)).join('') || empty('Замовлень поки немає');
}
function comparisons() {
  activeList=Math.min(activeList,Math.max(0,data.lists.length-1));
  const list=data.lists[activeList];
  const controls=`<div class="buttons">${data.lists.map((l,i)=>action('list',esc(l.name),i,i===activeList?'primary':'outline')).join('')}${action('new-list','+ Новий список')}</div>`;
  if(!list) return controls+empty('Створіть список, щоб порівняти товари');
  const columns=list.items.map(item).filter(Boolean);
  const attributes=[
    ['Товар',productLink],['Категорія',p=>category(p.category)],['Ціна',p=>money(p.price)],
    ['Рейтинг',p=>'★ '+p.rating+' / 5'],['Відгуків',p=>p.reviews],['Доставка',p=>p.delivery],
    ['Дії',p=>`<div class="buttons">${action('add','У кошик',p.id,'outline')}${removeBtn('uncompare',p.id)}</div>`]
  ];
  return controls+`<div class="buttons">${action('pick','+ Додати товар') }${action('rename','Перейменувати')}${removeBtn('remove','lists:'+activeList)}</div>`+
    (columns.length?`<div class="matrix"><table><tbody>${attributes.map(([label,fn])=>`<tr><th scope="row">${label}</th>${columns.map(p=>`<td>${fn(p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p>Додайте товари для порівняння.</p>');
}
function reviews() {
  return action('review','Написати відгук','','primary')+
    `<p class="note">Відгуки доступні у вашому кабінеті.</p>`+
    data.reviews.map((r,i)=>`<article class="review">${item(r.id)?productLink(item(r.id)):'Товар знято з продажу'}<small>${data.privateReviews!==false?'Покупець WIDE':nameOf(data)}</small>
      <p class="stars">${'★'.repeat(r.rating)} <small>${dateText(r.date)}</small></p><p>${esc(r.text)}</p>
      <div class="buttons">${action('edit-review','Редагувати',i)}${removeBtn('remove','reviews:'+i)}</div></article>`).join('');
}
function content(key,params) {
  switch(key) {
    case 'orders':return orders();
    case 'cart':return quantity(cart) ? rows(Object.keys(cart),key)+
      `<div class="checkout"><strong>Разом ${money(total(cart))}</strong>${action('checkout','Оформити замовлення','','primary')}</div>` : empty('Кошик порожній');
    case 'favorites':return rows(favorites,key)||empty('В обраному ще немає товарів');
    case 'viewed':return (data.history?'':'<p>Запис історії вимкнено в налаштуваннях.</p>')+
      (data.viewed.length?action('clear','Очистити історію')+rows(data.viewed,key):empty('Історія переглядів порожня'));
    case 'compare':return comparisons();
    case 'reviews':return reviews();
    case 'catalog': {
      const q=params.get('q')||'';
      const cat=params.get('category');
      const ids=catalog.filter(p=>(!cat||p.category===cat)&&(p.name+' '+category(p.category)).toLowerCase().includes(q.toLowerCase())).map(p=>p.id);
      return `<div class="buttons"><span>${esc(q||category(cat))} · Знайдено ${ids.length}</span>${cat||q?'<a href="#catalog">Усі товари</a>':''}</div>`+rows(ids,key);
    }
    default:return personal(key);
  }
}
function render() {
  const {key,params}=route();
  navigation();
  const title=signedIn?sections[key][0]:'Вхід у WIDE';
  document.title=title+' — WIDE';
  if(Wide.live&&!signedIn){
    panel.innerHTML='<section class="welcome"><img src="../assets/wide-mark.png" alt="WIDE"><h1>Мій WIDE</h1>'+action('login','Увійти або зареєструватися','','primary')+'<a href="../index.html">На головну</a></section>';
    icons();return;
  }
  panel.innerHTML=signedIn?`<h1>${title}</h1>${content(key,params)}`:
    `<section class="welcome"><img src="../assets/wide-mark.png" alt="WIDE"><h1>Вхід у WIDE</h1>
      <p>Відкрийте демонстраційний акаунт, збережений у цьому браузері. Підтвердження номера не потрібне.</p>
      ${action('login','Увійти в демоакаунт','','primary')}<a href="../index.html">На головну</a></section>`;
  icons();
}
function hideMenus(){
  $('#catalog-popover').hidden=true;
  $('#catalog-trigger').setAttribute('aria-expanded','false');
  $('#mobile-menu-button').setAttribute('aria-expanded','false');
  side.classList.remove('expanded');
}
function navigate(){
  hideMenus();
  modal.close();
  render();
  window.scrollTo({top:0,behavior:'instant'});
  panel.focus({preventScroll:true});
}
function dialog(title,body) {
  modal.innerHTML=`<div class="dialog-top"><h2 id="modal-title">${title}</h2>${action('cancel','<span aria-label="Закрити">×</span>','','close-button')}</div>${body}`;
  modal.showModal();
  modal.querySelector('input,select,textarea,.primary')?.focus();
}
function confirmAction(title,cmd,value='',button='Підтвердити') {
  dialog(title,`<div class="buttons">${action(cmd,button,value,'primary')}${action('cancel','Скасувати')}</div>`);
}
function persist(message,area='profile') {
  const expanded = [...panel.querySelectorAll('details')].map(d=>d.open);
  if(area==='profile') store.saveProfile(data);
  if(area==='cart') store.saveCart(cart);
  if(area==='favorites') store.saveFavorites(favorites);
  modal.close();
  render();
  panel.querySelectorAll('details').forEach((d,i)=>d.open=expanded[i]??d.open);
  if(Wide.live) store.flush().then(()=>notify(message)).catch(()=>{});
  else notify(message);
}
const productChoices = catalog.map(p=>[p.id,p.name]);
function openReview(id,index='') {
  const r=data.reviews[index];
  dialog(r?'Редагування відгуку':'Новий відгук',form('review',
    select('id','Товар',productChoices,r?.id||id)+select('rating','Оцінка',[5,4,3,2,1].map(n=>[n,'★'.repeat(n)]),r?.rating)+
    `<label>Відгук<textarea required maxlength="1200" name="text" rows="5">${esc(r?.text)}</textarea></label>`,'Зберегти відгук',index));
}
function openCheckout(){
  const recipients=[data,...data.recipients];
  const names=recipients.map((r,i)=>[i,r.first+' '+r.last+' · '+r.phone]);
  const places=data.addresses.map((a,i)=>[i,a.city+', '+a.address]);
  dialog('Оформлення замовлення',`<p>${Wide.live?'Перевірте дані для доставки. Оплата при отриманні.':'Демонстраційне замовлення без оплати.'}</p>`+
    form('checkout',select('recipient','Отримувач',names,0)+
      (places.length?select('place','Адреса доставки',places,0):input('address','Місто, вулиця і будинок або відділення'))+
      `<strong>До сплати ${money(total(cart))}</strong>`,'Підтвердити замовлення'));
}

function handleAction(button) {
  const {cmd,value:v}=button.dataset;
  const [key,i]=v.split(':');
  const list=data?.lists[activeList];
  const order=data?.orders.find(o=>String(o.number)===v);
  switch(cmd){
    case 'cancel':
      if(modal.open) modal.close();
      else {
        button.form.reset();
        for (const field of button.form.elements) field.setCustomValidity('');
        button.closest('details').open=false;
      }
      return;
    case 'connect':
      if(data.connections.includes(v)) data.connections=data.connections.filter(p=>p!==v);
      else data.connections.push(v);
      return persist('Демонстраційні зв’язки оновлено');
    case 'logout':return confirmAction('Вийти з акаунту WIDE?','signout','','Вийти');
    case 'copy':
      if(!navigator.clipboard) return notify(Wide.account.code);
      return navigator.clipboard.writeText(Wide.account.code).then(()=>notify('WIDE ID скопійовано')).catch(()=>notify(Wide.account.code));
    case 'others':return confirmAction('Завершити інші сесії?','end-others');
    case 'end-others':return Wide.logout(true).catch(e=>alert(e.message));
    case 'login':case 'signout':
      if(Wide.live) return cmd==='login'?Wide.openLogin():Wide.logout().catch(e=>alert(e.message));
      store.setSession(cmd==='login');
      reload();
      return go('personal');
    case 'edit': {
      const a=data[key][i]||{};
      const fields=key==='addresses'?input('city','Місто',a.city)+input('address','Вулиця, будинок, квартира або відділення',a.address):
        input('first','Ім’я',a.first)+input('last','Прізвище',a.last)+phone(a.phone);
      return dialog(key==='addresses'?'Адреса доставки':'Отримувач',form(key,fields,'Зберегти',i));
    }
    case 'default':
      data[key].unshift(...data[key].splice(Number(i),1));
      return persist('Основний запис змінено');
    case 'remove':
      return confirmAction({addresses:'Видалити адресу?',recipients:'Видалити отримувача?',reviews:'Видалити відгук?',lists:'Видалити список?'}[key],'confirmed-remove',v,'Видалити');
    case 'confirmed-remove':
      data[key].splice(Number(i),1);
      return persist('Видалено');
    case 'add':case 'minus':case 'delete-cart':
      if(cmd==='add' && (cart[v]||0)>=Math.min(item(v)?.stock??999,999)) return notify('Недостатньо товару на складі');
      cart[v]=(cart[v]||0)+(cmd==='add'?1:-1);
      if(cmd==='delete-cart'||cart[v]<=0) delete cart[v];
      return persist(cmd==='add'?'Додано в кошик':'Кошик оновлено','cart');
    case 'favorite':
      if(favorites.includes(v)) favorites=favorites.filter(id=>id!==v);
      else favorites.push(v);
      return persist(favorites.includes(v)?'Додано в обране':'Прибрано з обраного','favorites');
    case 'forget':
      data.viewed=data.viewed.filter(id=>id!==v);
      return persist('Прибрано з історії');
    case 'clear':return confirmAction('Очистити історію переглядів?','clear-all','','Очистити');
    case 'clear-all':
      data.viewed=[];
      return persist('Історію очищено');
    case 'review':return openReview(v);
    case 'edit-review':return openReview('',v);
    case 'checkout':return openCheckout();
    case 'repeat':
      for(const [id,n] of Object.entries(order.items)){
        const limit=Math.min(item(id)?.stock??999,999);
        if(item(id)&&limit>0) cart[id]=Math.min(limit,(cart[id]||0)+n);
      }
      persist('Товари додано в кошик','cart');
      return go('cart');
    case 'cancel-order':return confirmAction('Скасувати замовлення № '+v+'?','confirmed-cancel',v,'Так, скасувати');
    case 'confirmed-cancel':
      if(Wide.live) return Wide.rpc('status',{order_no:order.number,wanted:'Скасовано'}).then(()=>location.reload()).catch(err=>alert(err.message));
      order.status='Скасовано';
      return persist('Замовлення скасовано');
    case 'list':
      activeList=Number(v);
      return render();
    case 'new-list':case 'rename':
      return dialog(cmd==='rename'?'Змінити назву':'Новий список порівняння',
        form(cmd,input('name','Назва списку',cmd==='rename'?list.name:'')));
    case 'pick': {
      const options=productChoices.filter(([id])=>!list.items.includes(id));
      if(!options.length) return notify('Усі товари вже у списку');
      return dialog('Додати до порівняння',form('pick',select('id','Товар',options),'Додати'));
    }
    case 'compare': {
      const choices=data.lists.map((l,index)=>[String(index),l.name]).filter(([index])=>!data.lists[index].items.includes(v));
      return dialog('Додати до порівняння',form('compare',select('list','Список',[...choices,['new','Створити новий список']])+
        `<div ${choices.length?'hidden':''}>${input('name','Назва нового списку',category(item(v).category),'text','')}</div>`,'Додати',v));
    }
    case 'uncompare':
      list.items=list.items.filter(id=>id!==v);
      return persist('Товар прибрано зі списку');
  }
}
function submitForm(f) {
  const {form:kind,index}=f.dataset;
  const fields=new FormData(f);
  const values=Object.fromEntries([...fields].map(([k,v])=>[k,v.trim()]));
  function invalid(key,message) {
    const field=f.elements.namedItem(key);
    field.setCustomValidity(message);
    field.reportValidity();
  }
  for(const [key,value] of Object.entries(values)){
    if(!value && f.elements.namedItem(key).required) return invalid(key,'Заповніть це поле');
  }
  if(values.phone){
    values.phone=values.phone.replace(/[\s()-]/g,'').replace(/^0/,'+380').replace(/^380/,'+380');
    if(!/^\+380\d{9}$/.test(values.phone)) return invalid('phone','Введіть +380 і 9 цифр');
  }
  switch(kind){
    case 'account':case 'personal':case 'contacts':case 'pets':
      Object.assign(data,values);
      break;
    case 'settings':
      data.paperless=fields.has('paperless');
      data.history=fields.has('history');
      data.notifications=fields.has('notifications'); data.privateReviews=fields.has('privateReviews');
      break;
    case 'interests':
      data.interests=fields.getAll('interests');
      break;
    case 'addresses':case 'recipients':case 'review': {
      const entries=kind==='review'?data.reviews:data[kind];
      if(kind==='review') values.date=today();
      if(index==='') entries.push(values);
      else entries[index]=values;
      break;
    }
    case 'new-list':case 'rename':case 'compare':case 'pick': {
      if(kind==='new-list'||kind==='rename'||values.list==='new'){
        if(!values.name) return invalid('name','Укажіть назву списку');
        if(data.lists.some((l,i)=>l.name.toLowerCase()===values.name.toLowerCase() && !(kind==='rename'&&i===activeList)))
          return invalid('name','Такий список уже існує. Виберіть іншу назву.');
        if(kind==='rename') data.lists[activeList].name=values.name;
        else activeList=data.lists.push({name:values.name,items:[]})-1;
      } else if(kind==='compare') activeList=Number(values.list);
      if(kind==='pick'||kind==='compare') data.lists[activeList].items.push(kind==='pick'?values.id:index);
      persist('Список збережено');
      return go('compare');
    }
    case 'checkout': {
      const recipient=[data,...data.recipients][values.recipient];
      const address=data.addresses[values.place];
      if(Wide.live){
        if(!recipient.first||!recipient.last||!recipient.phone) return alert('Заповніть ім’я, прізвище й телефон отримувача в особистих даних.');
        f.querySelector('.primary').disabled=true;
        return Wide.checkout(cart,recipient.first+' '+recipient.last+', '+recipient.phone,address?address.city+', '+address.address:values.address)
          .finally(()=>f.querySelector('.primary').disabled=false);
      }
      const number=data.orders[0].number+1;
      data.orders.unshift({number,date:today(),status:'В обробці',items:{...cart},
        recipient:recipient.first+' '+recipient.last+', '+recipient.phone,
        address:address?address.city+', '+address.address:values.address,
        receipt:data.paperless?'Електронний чек':'Паперовий чек'});
      store.saveProfile(data);
      cart={};
      persist('Демозамовлення створено','cart');
      return go('orders');
    }
  }
  persist('Зміни збережено');
}
function safely(fn) {
  try {fn();}
  catch(error) {
    console.error(error);
    reload();
    modal.close();
    render();
    notify('Не вдалося зберегти зміни. Перевірте доступ до сховища браузера.');
  }
}
document.addEventListener('submit',e=>{
  if(!e.target.dataset.form) return;
  e.preventDefault();
  safely(()=>submitForm(e.target));
});
document.addEventListener('input',e=>e.target.setCustomValidity?.(''));
document.addEventListener('change',e=>{
  if(e.target.name==='list') {
    const name=e.target.form.elements.namedItem('name');
    name.closest('div').hidden=e.target.value!=='new';
    name.setCustomValidity('');
  }
});
function remember(e){
  const link=e.target.closest('[data-view]');
  if(Wide.live || !link || !data?.history) return;
  const id=link.dataset.view;
  data.viewed=[id,...data.viewed.filter(v=>v!==id)];
  safely(()=>store.saveProfile(data));
}
document.addEventListener('auxclick',e=>{if(e.button===1) remember(e);});
document.addEventListener('click',e=>{
  remember(e);
  const button=e.target.closest('[data-cmd]');
  if(button) safely(()=>handleAction(button));
  if(!e.target.closest('.catalog-wrap')) $('#catalog-popover').hidden=true;
  $('#catalog-trigger').setAttribute('aria-expanded',String(!$('#catalog-popover').hidden));
  if(e.target.closest('a[href^="#"]')) hideMenus();
});
function setupHeader() {
  $('.announcement-close').onclick=()=>$('.announcement').remove();
  $('#account-button').onclick=()=>go('personal');
  $('#favorites-button').onclick=()=>go('favorites');
  window.wideCart.onCheckout(()=>signedIn ? openCheckout() : go('personal'));
  document.addEventListener('wide-shopping-change',()=>{
    ({cart,favorites}=store.getShopping());
    if(['cart','favorites','catalog','viewed'].includes(route().key)) render();
    else { navigation(); icons(); }
  });
  $('#mobile-menu-button').onclick=()=>{
    if(!signedIn) return go('personal');
    const open=side.classList.toggle('expanded');
    $('#mobile-menu-button').setAttribute('aria-expanded',String(open));
    if(open) window.scrollTo({top:0,behavior:'instant'});
  };
  const menu=$('#catalog-popover');
  menu.innerHTML='<a href="#catalog">'+icon('layout-grid')+'Усі товари</a>'+
    categories.map(c=>`<a href="#catalog?category=${c.id}">${icon(c.icon)}${c.name}</a>`).join('');
  $('#catalog-trigger').onclick=()=>menu.hidden=!menu.hidden;
  document.addEventListener('keydown',e=>{if(e.key==='Escape') hideMenus();});
  for(const prefix of ['','mobile-']){
    const search=$('#'+prefix+'search-input');
    $('#'+prefix+'search-form').onsubmit=e=>{
      e.preventDefault();
      go('catalog?q='+encodeURIComponent(search.value.trim()));
    };
    search.oninput=()=>{
      $('#search-clear').hidden=!search.value;
      $(prefix?'#search-input':'#mobile-search-input').value=search.value;
    };
  }
  $('#search-clear').onclick=()=>{
    $('#search-input').value='';
    $('#search-input').oninput();
    $('#search-input').focus();
    if(route().key==='catalog') go('catalog');
  };
}
setupHeader();
reload();
render();
window.addEventListener('hashchange',navigate);
store.watch(key=>{
  if(key==='wide-cart'||key==='wide-favorites'){
    ({cart,favorites}=store.getShopping());
    if(Wide.live && key==='wide-cart') data=store.getProfile();
    if(key==='wide-cart' && modal.querySelector('[data-form="checkout"]') && modal.open) modal.close();
    if(['cart','favorites','catalog','viewed','orders'].includes(route().key)) render();
    else { navigation(); icons(); }
  } else {
    if(key==='wide-profile-v1' && data){
      const latest=store.getProfile();
      if(JSON.stringify({...data,viewed:latest.viewed})===JSON.stringify(latest)){
        data.viewed=latest.viewed;
        if(route().key==='viewed') render();
        return;
      }
    }
    reload();
    modal.close();
    render();
  }
});
