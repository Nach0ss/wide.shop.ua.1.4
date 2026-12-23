(() => {
  const script=document.currentScript;
  const root=new URL('.',script.src);
  const page=script.dataset.page;
  const config=window.WIDE_CONFIG;
  const live=Boolean(config?.url || config?.publishableKey);
  const $=s=>document.querySelector(s);
  const load=path=>new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src=new URL(path,root);
    tag.onload=resolve;
    tag.onerror=()=>reject(new Error('Не вдалося завантажити '+path));
    document.head.append(tag);
  });
  let client, account, userId;
  async function rpc(name,params={}) {
    const {data,error}=await client.rpc('wide_'+name,params);
    if(error) throw new Error(error.message);
    return data;
  }
  function photo(id,width=520,extra=''){
    return id.startsWith('photo-') ? `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=82${extra}` :
      client.storage.from('wide-products').getPublicUrl(id).data.publicUrl;
  }
  function profileURL(hash='') {return new URL('profile/index.html'+hash,root).href;}
  async function logout(others=false){
    await window.profileStore.flush();
    const {error}=await client.auth.signOut({scope:others?'others':'local'});
    if(error) throw error;
    if(page==='profile') location.reload();
    else location.replace(profileURL(others?'#settings':''));
  }
  function openLogin(){
    if(live && account) { window.profileStore.flush().then(()=>location.href=profileURL()); return; }
    const dialog=$('#account-dialog');
    if(!dialog) {location.href=profileURL();return;}
    if(!live) {
      dialog.querySelector('p').textContent='Демонстраційний режим. Відкрийте локальний кабінет без SMS.';
      dialog.querySelector('form').innerHTML='<button class="checkout-button">Відкрити демоакаунт</button>';
      dialog.querySelector('form').onsubmit=e=>{
        e.preventDefault();window.profileStore.setSession(true);location.href=profileURL();
      };
      dialog.showModal();return;
    }
    let mode=config.phoneOTP?'login':'start', number='';
    function step() {
      const register=mode==='register', otp=mode==='otp', start=mode==='start';
      dialog.innerHTML=`<button type="button" class="close-button dialog-close" aria-label="Закрити">×</button>
      <img class="dialog-logo" src="${root}assets/wide-mark-purple.png" alt="WIDE">
      <h2>${start?'Мій WIDE':otp?'Код із SMS':register?'Створити акаунт':'Увійти у WIDE'}</h2>
      <p>${start?'Для реєстрації вкажіть номер для доставки. Вхід у наявний акаунт доступний через пошту.':config.phoneOTP?'Підтвердіть номер телефону.':register?'Номер для доставки. Для входу використовуйте пошту та пароль.':'Введіть пошту та пароль свого акаунту.'}</p>
      <form>
      ${otp?'<label>Код із SMS<input required name="token" autocomplete="one-time-code" inputmode="numeric"></label>':
       (start||register||config.phoneOTP?'<label>Номер телефону<input type="tel" name="phone" value="+380" required autocomplete="tel" maxlength="18"></label>':'')+
       (config.phoneOTP||start?'':`<label>Електронна пошта<input type="email" name="email" required autocomplete="email"></label>
       <label>Пароль<input type="password" name="password" required minlength="8" autocomplete="${register?'new':'current'}-password"></label>`)}
      <p role="status"></p><button class="checkout-button">Продовжити →</button>
      <button type="button" class="auth-switch">${start?'Увійти через пошту':register||otp?'Повернутися до входу':'Зареєструватися'}</button></form>`;
      dialog.querySelector('.close-button').onclick=()=>dialog.close();
      dialog.querySelector('.auth-switch').onclick=()=>{mode=start||register||otp?'login':'register';step();};
      const form=dialog.querySelector('form');
      if(form.elements.phone && /^\+380\d{9}$/.test(number)) form.elements.phone.value=number;
      form.onsubmit=async e=>{
        e.preventDefault();
        const values=Object.fromEntries(new FormData(form));
        const status=form.querySelector('[role=status]');
        const submit=form.querySelector('.checkout-button');
        submit.disabled=true;
        try {
          if(values.phone){
            number=values.phone.replace(/[\s()-]/g,'');
            if(!/^\+380\d{9}$/.test(number)) throw Error('Введіть +380 та 9 цифр.');
          }
          if(start){mode='register';step();return;}
          const credentials={email:values.email,password:values.password};
          const {data,error}=await (otp?client.auth.verifyOtp({phone:number,token:values.token,type:'sms'}):
            config.phoneOTP?client.auth.signInWithOtp({phone:number,options:{shouldCreateUser:register}}):
            register?client.auth.signUp({...credentials,options:{emailRedirectTo:profileURL(),data:{contact_phone:number}}}):
            client.auth.signInWithPassword(credentials));
          if(error) throw error;
          if(data.session) {
            if(page==='profile') location.reload();
            else location.replace(profileURL());
          }
          else if(config.phoneOTP){mode='otp';step();}
          else status.textContent='Перевірте пошту та підтвердьте реєстрацію за посиланням.';
        } catch(err){status.textContent=err.message;}
        finally {submit.disabled=false;}
      };
    }
    step();dialog.showModal();
  }

  // Synchronous view of a server snapshot. Writes are serialized, versioned and
  // re-read on conflict. Role, ID, sessions and orders never enter profile patches.
  function connectStore(){
    const defaults={first:'',last:'',phone:'',email:'',birthday:'',gender:'Не вказано',interests:[],pets:'',
      recipients:[],addresses:[],paperless:true,history:true,viewed:[],lists:[],reviews:[],notifications:true,privateReviews:true};
    const allowed=new Set(window.WIDE_PRODUCTS.map(p=>p.id));
    let info={...defaults,...account?.info};
    let pending=Promise.resolve(),failed=false;
    const listeners=[];
    const channel=window.BroadcastChannel && new BroadcastChannel('wide-refresh');
    const guestKey='wide-guest-shopping';
    if(!account) {
      try {Object.assign(info,JSON.parse(localStorage.getItem(guestKey))||{});}catch{}
    }
    function shopping(){
      return {favorites:(info.favorites||[]).filter(id=>allowed.has(id)),cart:Object.fromEntries(
        Object.entries(info.cart||{}).filter(([id,n])=>allowed.has(id)&&Number.isInteger(n)&&n>0))};
    }
    const snapshot=()=>structuredClone({...info,orders:account?.orders||[]});
    function patch(values,key) {
      if(failed) throw Error('Оновіть сторінку');
      values=structuredClone(values);
      Object.assign(info,values);
      if(!account){
        localStorage.setItem(guestKey,JSON.stringify(shopping()));
        channel?.postMessage({key});return;
      }
      pending=pending.then(async()=>{
        if(failed) return;
        account.revision=await rpc('save',{patch:values,expected:account.revision});
        channel?.postMessage({key});
      }).catch(error=>{
        failed=true;
        window.alert('Зміни не збережено. '+error.message);
        location.reload();
      });
    }
    const flush=async()=>{await pending;if(failed) throw Error('Дані змінилися. Оновіть сторінку.');};
    if(channel) channel.onmessage=async event=>{
      await flush();
      if(account){
        const fresh=await rpc('me');
        if(fresh.code!==account.code || fresh.role!==account.role) return location.reload();
        if(fresh.revision<=account.revision) return;
        Object.assign(account,fresh);
        info={...defaults,...fresh.info};
      } else info=JSON.parse(localStorage.getItem(guestKey)||'{}');
      listeners.forEach(fn=>fn(event.data.key));
    };
    window.profileStore={
      signedIn:()=>!!account, getProfile:snapshot,getShopping:shopping,
      watch:fn=>listeners.push(fn),flush,
      saveProfile(value){
        if(!account) throw Error('Увійдіть у WIDE');
        const delta=Object.fromEntries(Object.keys(defaults).filter(k=>JSON.stringify(value[k])!==JSON.stringify(info[k])).map(k=>[k,value[k]]));
        if(Object.keys(delta).length) patch(delta,'wide-profile-v1');
      },
      saveCart:cart=>patch({cart},'wide-cart'),
      saveFavorites:favorites=>patch({favorites},'wide-favorites'),
      recordView(id){
        if(!account||!info.history||!allowed.has(id)||info.viewed[0]===id) return false;
        patch({viewed:[id,...info.viewed.filter(i=>i!==id)].slice(0,80)},'wide-profile-v1');
        return true;
      }
    };
    if(account){
      const guest=JSON.parse(localStorage.getItem(guestKey)||'{}');
      if(Object.keys(info.cart||{}).some(id=>!allowed.has(id))) patch({cart:shopping().cart},'wide-cart');
      if(guest.cart||guest.favorites){
        const merged=shopping();
        for(const [id,n] of Object.entries(guest.cart||{})) if(allowed.has(id)) merged.cart[id]=Math.max(merged.cart[id]||0,n);
        merged.favorites=[...new Set([...merged.favorites,...(guest.favorites||[])])];
        patch(merged,'wide-cart');
        flush().then(()=>localStorage.removeItem(guestKey));
      }
    }
  }

  async function checkout(lines,recipient_name,destination){
    if(!account) return openLogin();
    if(!window.WIDE_ACCEPTING) return alert('Приймання замовлень тимчасово призупинено.');
    try{
      await window.profileStore.flush();
      const quoted_total=window.WIDE_PRODUCTS.reduce((sum,p)=>sum+(lines[p.id]||0)*p.price,0);
      await rpc('checkout',{lines,recipient_name,destination,quoted_total});
      if(window.BroadcastChannel) {
        const channel=new BroadcastChannel('wide-refresh');
        channel.postMessage({key:'wide-cart'});
        channel.close();
      }
      location.assign(profileURL('#orders'));
      if(page==='profile') location.reload();
    }catch(e){window.alert(e.message);}
  }
  async function start(){
    if(!config) throw Error('Відсутній wide-config.js');
    if(live){
      if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url)||!config.publishableKey.startsWith('sb_publishable_'))
        throw Error('Перевірте URL і публічний ключ Supabase.');
      await load('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js');
      client=window.supabase.createClient(config.url,config.publishableKey);
      const {data:{session},error}=await client.auth.getSession();
      if(error) throw error;
      userId=session?.user.id;
      if(userId){
        try {account=await rpc('me');}
        catch(error){
          if(error.message.includes('Недійсна сесія')) await client.auth.signOut({scope:'local'});
          throw error;
        }
      }
      client.auth.onAuthStateChange((event,s)=>{
        if(s?.user.id!==userId && event!=='INITIAL_SESSION'){
          if(page==='profile'||(!userId && event!=='SIGNED_IN')) location.reload();
          else location.replace(profileURL());
        }
      });
      const catalog=await rpc('catalog');
      window.WIDE_PRODUCTS=catalog.products;
      window.WIDE_CATEGORIES=catalog.categories;
      window.WIDE_ACCEPTING=catalog.accepting;
      connectStore();
    }
    if(!live && page==='profile'){
      const demo=document.createElement('div');
      demo.className='wide-demo';
      demo.textContent='Деморежим · Використовуйте тестові дані. Зміни зберігаються лише в цьому браузері.';
      $('.cabinet').before(demo);
    }
    window.Wide={live,client,account,userId,rpc,logout,photo,checkout,openLogin,root,profileURL};
    if(page==='admin') return load('admin/admin.js');
    if(live && !window.WIDE_ACCEPTING){
      const note=document.createElement('div');
      note.className='wide-demo';
      note.textContent='Приймання замовлень тимчасово призупинено. Товари можна зберігати в кошику.';
      $('.site-header').after(note);
    }
    let dialog=$('#account-dialog');
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.id='account-dialog';dialog.className='account-dialog';
      dialog.innerHTML=`<button class="close-button dialog-close">×</button><img class="dialog-logo" alt="WIDE" src="${root}assets/wide-mark-purple.png"><h2>Мій WIDE</h2><p></p><form></form>`;
      document.body.append(dialog);
    }
    dialog.querySelector('.close-button').onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    dialog.onclose=()=>dialog.querySelector('form')?.reset();
    if(page!=='profile') $('#account-button').onclick=openLogin;
    if($('#sidebar-account-button')){
      $('#sidebar-account-button').onclick=openLogin;
      if(account) $('#sidebar-account-button').textContent='Мій кабінет WIDE';
    }
    if(live && $('#checkout-form')){
      $('#checkout-dialog p').textContent='Вкажіть отримувача і повну адресу доставки.';
      $('#order-city').previousElementSibling.textContent='Місто, вулиця й будинок або відділення';
      $('#checkout-dialog small').textContent='Оплата при отриманні';
      $('#order-phone').pattern='(?:[+]38)?0[0-9]{9}';
      $('#order-phone').title='Вкажіть 10 цифр або номер у форматі +380XXXXXXXXX';
      if(account){
        const {first,last,phone,addresses}=account.info;
        $('#order-name').value=[first,last].filter(Boolean).join(' ');
        $('#order-phone').value=phone||'';
        if(addresses?.length) $('#order-city').value=addresses[0].city+', '+addresses[0].address;
      }
    }
    await load('cart.js');
    await load({home:'app.js',profile:'profile/profile.js',product:'product-page.js'}[page]);
  }
  start().catch(err=>{
    const notice=document.createElement('section');
    notice.className='wide-error';
    notice.textContent='Не вдалося відкрити WIDE. '+err.message+' ';
    const retry=document.createElement('button');
    retry.textContent='Спробувати ще раз';retry.onclick=()=>location.reload();
    notice.append(retry);document.body.prepend(notice);
  });
})();
