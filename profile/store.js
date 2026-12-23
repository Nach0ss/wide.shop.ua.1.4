// Local demo adapter. Only cart and favorites use the storefront's shared keys.
window.profileStore = (() => {
  const key = 'wide-profile-v1';
  const session = 'wide-profile-session';
  const products = new Set(window.WIDE_PRODUCTS.map(p => p.id));
  const initial = {
    first: 'Олександр', last: 'Коваленко', phone: '+380000000000', email: 'oleksandr@example.com',
    birthday: '1997-05-18', gender: 'Чоловіча', interests: [], pets: '',
    recipients: [], addresses: [], paperless: true, history: true, connections: [],
    viewed: [], lists: [{name:'Аудіо', items:['buds','speaker']}],
    reviews: [],
    orders: [
      {number: 10482, date: '2026-12-20', status: 'В обробці', items: {watch:1}, address:'Київ, відділення № 2'},
      {number: 10426, date: '2026-12-09', status: 'Отримано', items: {buds:1, lamp:1}, address:'Київ, відділення № 2'}
    ]
  };

  function read(k, fallback) {
    try { return JSON.parse(localStorage.getItem(k)) ?? fallback; }
    catch { return fallback; }
  }
  function save(k, data) {
    localStorage.setItem(k, JSON.stringify(data));
  }
  function getProfile() {
    return {...structuredClone(initial), ...read(key, {})};
  }
  function recordView(id) {
    if (!products.has(id) || !read(session, true)) return false;
    const profile = getProfile();
    if (!profile.history || profile.viewed[0] === id) return false;
    profile.viewed = [id, ...profile.viewed.filter(other => other !== id)];
    try { save(key, profile); return true; }
    catch { return false; }
  }
  function getShopping() {
    const favorites = read('wide-favorites', []);
    const cart = read('wide-cart', {});
    return {
      favorites: Array.isArray(favorites) ? favorites.filter(id => products.has(id)) : [],
      cart: Object.fromEntries(Object.entries(cart).filter(([id,n]) => products.has(id) && Number.isInteger(n) && n>0))
    };
  }
  return {
    getProfile, getShopping, recordView,
    signedIn: () => read(session, true),
    setSession: active => save(session, active),
    saveProfile: data => save(key, data),
    saveCart: items => save('wide-cart', items),
    saveFavorites: items => save('wide-favorites', items),
    watch: callback => window.addEventListener('storage', e => {
      if ([key, session, 'wide-cart','wide-favorites', null].includes(e.key)) callback(e.key);
    })
  };
})();
