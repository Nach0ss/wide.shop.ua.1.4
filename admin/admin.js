(() => {
'use strict';
const $=s=>document.querySelector(s);
const panel=$('#panel'), modal=$('#modal'), section=document.body.dataset.section;
const owner=Wide.account?.role==='SUPER_ADMIN';
const permitted=owner||Wide.account?.role==='ADMIN';
const menu={
  dashboard:['Огляд','layout-dashboard'],products:['Товари','package'],categories:['Категорії','layers'],
  orders:['Замовлення','shopping-bag'],users:['Користувачі','users'],
  ...(owner?{roles:['Керування ролями','shield-check'],audit:['Журнал дій','history'],settings:['Системні налаштування','settings']}: {})
};
const url=page=>'admin/'+(page==='dashboard'?'':page+'/')+'index.html';
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const price=n=>n.toLocaleString('uk-UA')+' ₴';
const date=x=>new Date(x).toLocaleString('uk-UA');
const api=(task,payload={})=>Wide.rpc('admin',{task,payload});
const products=window.WIDE_PRODUCTS, categories=window.WIDE_CATEGORIES;
const roles=['USER','ADMIN','SUPER_ADMIN'];
const statuses=['В обробці','Підтверджено','Відправлено','Отримано','Скасовано'];
const button=(cmd,label,id='',style='link')=>`<button type="button" class="${style}" data-action="${cmd}" data-id="${esc(id)}">${label}</button>`;
const input=(name,label,val='',attrs='required')=>`<label>${label}<input name="${name}" value="${esc(val)}" ${attrs}></label>`;
const options=(arr,v)=>arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
const table=(titles,rows)=>`<div class="matrix"><table><thead><tr>${titles.map(t=>'<th>'+t+'</th>').join('')}</tr></thead>
  <tbody>${rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table>
  ${rows.length?'':'<p>Немає записів</p>'}</div>`;
let users=[], orders=[], selected;
function error(err){
  const box=modal.open?$('#modal output'):$('#failure');
  if(box) box.textContent=err.message;
  else panel.textContent=err.message;
}
function edit(title,fields,save){
  modal.innerHTML=`<div class="dialog-top"><h2 id="modal-title">${title}</h2>${button('close','×','','close-button')}</div>
    <form><div class="fields">${fields}</div><div class="buttons"><button class="primary">Зберегти</button>${button('close','Скасувати')}</div><output></output></form>`;
  modal.showModal();
  modal.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    const btn=e.submitter;
    btn.disabled=true;
    try{await save(Object.fromEntries(new FormData(e.target)));location.reload();}
    catch(err){error(err);btn.disabled=false;}
  };
}
function productForm(id){
  if(!categories.length) throw Error('Додайте категорію перед створенням товару.');
  const p=products.find(p=>p.id===id)||{};
  edit(id?'Редагування товару':'Новий товар',
    input('name','Назва',p.name,'maxlength="180" required')+
    `<label>Категорія<select name="category">${categories.map(c=>`<option value="${c.id}" ${c.id===p.category?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label>Опис<textarea name="description" rows="4" maxlength="5000">${esc(p.description)}</textarea></label>`+
    input('price','Ціна, ₴',p.price,'type="number" min="1" required')+
    input('oldPrice','Ціна до знижки, ₴',p.oldPrice,'type="number" min="1"')+
    input('stock','На складі, шт.',p.stock??0,'type="number" min="0" required')+
    `<label>Фото до 5 МБ<input type="file" name="photo" accept="image/png,image/webp,image/jpeg" ${id?'':'required'}></label>`,
    async v=>{
      let image=p.image;
      if(v.oldPrice && +v.oldPrice<=+v.price) throw Error('Ціна до знижки має бути вищою за поточну.');
      if(v.photo.size){
        const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[v.photo.type];
        if(!ext||v.photo.size>5242880) throw Error('Оберіть PNG, JPEG або WebP до 5 МБ.');
        image=Wide.userId+'/'+crypto.randomUUID()+'.'+ext;
        const {error}=await Wide.client.storage.from('wide-products').upload(image,v.photo);
        if(error) throw error;
      }
      if(!image) throw Error('Додайте фото.');
      await api('product',{id:p.id,name:v.name.trim(),description:v.description,category:v.category,price:+v.price,
        oldPrice:v.oldPrice?+v.oldPrice:null,stock:+v.stock,oldStock:p.stock,image});
    });
}
const userName=u=>esc([u.first,u.last].filter(Boolean).join(' ')||'Покупець WIDE');
function userTable(list){
  return table(['Користувач','WIDE ID','Роль','Статус',''],list.map(u=>[userName(u),u.code,u.role,
    u.active?'Активний':'Призупинено',button('user','Профіль',u.code)]));
}
function showUser(u){
  selected=u;
  const canChange=section==='roles' && owner && u.code!==Wide.account.code;
  $('#result').innerHTML=`<section class="user-box"><h2>${userName(u)}</h2>
    <p>${u.code} · ${u.role} · ${u.active?'Активний':'Призупинено'}</p><p>Реєстрація · ${date(u.joined)}</p>
    ${canChange?`<div class="buttons"><select aria-label="Нова роль" id="role">${options(roles,u.role)}</select>
      ${button('role','Призначити роль','','primary')}${button('active',u.active?'Призупинити акаунт':'Активувати акаунт')}</div>`:
    (owner && section!=='roles'?`<a class="outline" href="${url('roles')}?id=${encodeURIComponent(u.code)}">Керування ролями</a>`:'')}</section>`;
  $('#result').scrollIntoView({block:'center'});
}
async function lookup(code){
  const id=code.trim().toUpperCase().replace(/^#?/,'#');
  const [person]=await api('users',{id});
  if(!person){$('#result').textContent='Користувача не знайдено';return;}
  showUser(person);
}
async function changeAccess(toggle) {
  const u=selected, desired=toggle?u.role:$('#role').value;
  if(!toggle && desired===u.role) throw Error('Виберіть іншу роль.');
  const prompt=toggle?`${u.active?'Призупинити':'Активувати'} акаунт ${u.code}?`:
    `Ви впевнені, що хочете змінити роль цього користувача з ${u.role} на ${desired}?`;
  if(!confirm(prompt)) return;
  const {result}=await Wide.rpc('access',{target_id:u.code,expected_role:u.role,desired_role:desired,expected_active:u.active,enabled:toggle?!u.active:u.active});
  if(result!=='ok') throw Error(result);
  location.href=url('roles')+'?id='+encodeURIComponent(u.code);
  if(new URLSearchParams(location.search).get('id')===u.code) location.reload();
}
async function content(){
  switch(section){
    case 'dashboard': {
      const d=await api('dashboard');
      return `<div class="metrics">${Object.entries({products:'Товарів',orders:'Замовлень',new:'Нових замовлень',users:'Користувачів',empty:'Закінчились на складі'})
        .map(([k,title])=>`<a href="${url(['new','orders'].includes(k)?'orders':k==='users'?'users':'products')}">${title}<strong>${d[k]}</strong></a>`).join('')}</div>`;
    }
    case 'products':return button('product','+ Додати товар','','primary')+table(['Товар','Ціна','Залишок','Дії'],products.map(p=>[
      `<a class="product-ref" href="product.html?id=${p.id}"><img alt="" src="${Wide.photo(p.image,150)}">${esc(p.name)}</a>`,
      (p.oldPrice?'<s>'+price(p.oldPrice)+'</s><br>':'')+price(p.price),p.stock,
      button('product','Редагувати',p.id)+' '+button('delete-product','Видалити',p.id,'link danger')]));
    case 'categories':return button('category','+ Додати категорію','','primary')+table(['Назва','Товарів','Дії'],categories.map(c=>[
      esc(c.name),products.filter(p=>p.category===c.id).length,button('category','Редагувати',c.id)+' '+button('delete-category','Видалити',c.id,'link danger')]));
    case 'orders':
      orders=await api('orders');
      return orders.map(o=>`<details class="fold"><summary>№ ${o.number} · ${price(o.total)} · ${o.status}</summary>
        <div class="inside"><p>${date(o.created)} · ${o.code}</p><p>${esc(o.recipient)} · ${esc(o.address)} · ${esc(o.receipt)}</p>
        ${Object.values(o.snapshot).map(p=>`<p>${esc(p.name)} · ${p.qty} × ${price(p.price)}</p>`).join('')}
        ${statuses.slice(-2).includes(o.status)?'':`<div class="buttons"><select aria-label="Статус">${options(statuses,o.status)}</select>${button('status','Змінити статус',o.number,'primary')}</div>`}</div></details>`).join('')||'Замовлень ще немає';
    case 'users':case 'roles':
      users=await api('users');
      return `<form id="find" class="buttons">${input('code','WIDE ID','','placeholder="#AA010101XOA" required')}<button class="primary">Знайти користувача</button></form>
        <div id="result" aria-live="polite"></div>`+(section==='users'?userTable(users):['SUPER_ADMIN','ADMIN'].map(role=>'<h2>'+role+'</h2>'+userTable(users.filter(u=>u.role===role))).join(''));
    case 'audit':return table(['Дата','Хто','Операція','Об’єкт','Було','Стало','Результат'],(await api('audit')).map(a=>
      [date(a.moment),a.actor,a.operation,a.target,a.previous,a.next,a.result].map(esc)));
    case 'settings':return `<label class="tick"><input type="checkbox" id="accept" ${window.WIDE_ACCEPTING?'checked':''}>Приймати нові замовлення</label><br>`+button('save','Зберегти','','primary');
  }
}

async function start(){
  const side=$('#side'), toggle=$('#menu');
  if(!permitted || !Object.hasOwn(menu,section)){
    toggle.hidden=true;
    panel.innerHTML=`<h1>Доступ обмежено</h1><p>${!Wide.live?'Адміністрація недоступна в деморежимі.':!Wide.account?'Увійдіть до свого акаунту.':'Для цього розділу потрібні додаткові права.'}</p>
      <a class="outline" href="profile/index.html">Мій кабінет</a>`;
    return;
  }
  side.hidden=false;
  side.innerHTML=`<a class="identity" href="profile/index.html"><i data-lucide="user"></i><span>${Wide.account.code}<small>${Wide.account.role}</small></span></a>`+
    Object.entries(menu).map(([key,[label,icon]])=>(key==='roles'?'<h3>Головна адміністрація</h3>':'')+
    `<a href="${url(key)}" ${key===section?'aria-current="page"':''}><i data-lucide="${icon}"></i>${label}</a>`).join('');
  toggle.onclick=()=>toggle.setAttribute('aria-expanded',side.classList.toggle('expanded'));
  $('#lookup').hidden=false;
  $('#lookup').onsubmit=e=>{
    e.preventDefault();
    location.href=url('users')+'?id='+encodeURIComponent($('#lookup input').value.trim());
  };
  document.title=menu[section][0]+' — Адміністрація WIDE';
  panel.innerHTML=`<h1>${menu[section][0]}</h1><div role="alert" id="failure"></div>${await content()}`;
  window.lucide?.createIcons();
  const find=$('#find');
  if(find){
    const field=find.elements.namedItem('code');
    find.onsubmit=e=>{e.preventDefault();lookup(field.value).catch(error);};
    field.value=new URLSearchParams(location.search).get('id')||'';
    if(field.value) await lookup(field.value);
  }
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');
  if(!b||!permitted)return;
  const {action,id}=b.dataset;
  $('#failure').textContent='';
  b.disabled=true;
  try{
    switch(action){
      case 'close':modal.close();break;
      case 'product':productForm(id);break;
      case 'category':
        edit(id?'Редагування категорії':'Нова категорія',input('name','Назва',categories.find(c=>c.id===id)?.name,'required maxlength="80"'),
          v=>api('category',{id:id||undefined,name:v.name.trim()}));break;
      case 'delete-product':case 'delete-category':
        if(confirm(action==='delete-product'?'Видалити товар із каталогу?':'Видалити категорію?')){
          await api(action,{id});location.reload();
        }
        break;
      case 'user':await lookup(id);break;
      case 'role':case 'active':await changeAccess(action==='active');break;
      case 'status':
        await Wide.rpc('status',{order_no:Number(id),wanted:b.parentElement.querySelector('select').value});
        location.reload();break;
      case 'save':
        await api('settings',{accepting:$('#accept').checked});
        $('#notice').textContent='Налаштування збережено';
        setTimeout(()=>$('#notice').textContent='',2400);break;
    }
  } catch(err){error(err);}
  finally{b.disabled=false;}
});
start().catch(error);
})();
