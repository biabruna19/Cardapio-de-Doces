// Camada de dados: Firebase (quando configurado) ou localStorage (modo de teste).
// Coleções: categories, items e config/settings.
import { firebaseConfig } from './firebase-config.js';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const MODE = firebaseConfig.apiKey ? 'firebase' : 'local';
const LS_KEY = 'alexia-vitoria-app-v1';

// Tipos de categoria: definem como os itens são cobrados e escolhidos no pedido.
export const KINDS = {
  massa:    { label: 'Massa de bolo (preço por kg, cliente escolhe 1)', short: 'por kg', price: true },
  recheio:  { label: 'Recheio (sem preço, cliente escolhe até o limite)', short: 'sabores', price: false },
  adicional:{ label: 'Adicional do bolo (preço fixo ou por kg)', short: 'adicional', price: true, perKg: true },
  docinho:  { label: 'Docinhos (sabores, preço por quantidade)', short: 'docinhos', price: false },
  unidade:  { label: 'Produto por unidade (preço por unidade)', short: 'por unidade', price: true },
};

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);

export const DEFAULT_SETTINGS = {
  storeName: 'Alexia Vitória',
  tagline: 'Escolha os sabores, recheios e decorações e faça sua encomenda de forma simples.',
  whatsapp: '',
  heroImg: 'img/hero.jpg',
  docinhoPrecoPequeno: 1.00,
  docinhoPrecoCento: 0.85,
  docinhoPasso: 10,
  maxRecheios: 2,
  pesoMinimo: 0.5,   // kg (0,5 = 500 g)
  pesoMaximo: 10,
  pesoPasso: 0.5,
  avisoAdereços: 'Adereços além do chantilly, como topos e laços, são cobrados à parte do quilo.',
  avisoSinal: 'Encomendas com sinal de 50% do valor.',
  tipos: [
    { id: 'bolo', name: 'Bolo', desc: 'Monte do seu jeito: massa, recheio e decoração', img: 'img/cat-massas.jpg', order: 0, active: true },
    { id: 'docinhos', name: 'Docinhos', desc: 'Para a sua festa', img: 'img/cat-docinhos.jpg', order: 1, active: true },
  ],
  regras: [],
};

export function defaultData() {
  const c = (id, name, kind, img, order) => ({ id, name, kind, desc: '', img, order, active: true });
  const categories = [
    c('massas', 'Massas', 'massa', 'img/cat-massas.jpg', 0),
    c('recheios', 'Recheios', 'recheio', 'img/cat-recheios.jpg', 1),
    c('docinhos', 'Docinhos', 'docinho', 'img/cat-docinhos.jpg', 2),
    c('adicionais', 'Frutas e Decoração', 'adicional', 'img/cat-frutas.jpg', 3),
  ];
  let o = 0;
  const it = (catId, name, extra = {}) => ({ id: uid(), catId, name, desc: '', price: null, perKg: false, img: '', active: true, order: o++, ...extra });
  const items = [
    it('massas', 'Massa de Chocolate', { price: 80 }),
    it('massas', 'Massa Branca', { price: 70 }),
    it('massas', 'Bolo de Cenoura', { price: 70 }),
    ...['Ninho', 'Doce de Leite', 'Brigadeiro', 'Brigadeiro Trufado', 'Beijinho', 'Paçoca'].map(n => it('recheios', n)),
    it('adicionais', 'Frutas', { price: 10, desc: 'Morango, uva, abacaxi ou ameixa' }),
    it('adicionais', 'Nutella', { price: 14, desc: 'Recheio e/ou decoração' }),
    ...['Ninho', 'Brigadeiro', 'Beijinho', 'Brigadeiro Trufado', 'Paçoca', 'Dois Amores', 'Bicho de Pé'].map(n => it('docinhos', n)),
  ];
  return { settings: { ...DEFAULT_SETTINGS }, categories, items };
}

// ---------------- Firebase ----------------
let fb = null;
async function firebase() {
  if (fb) return fb;
  const app = await import(FB + 'firebase-app.js');
  const fs = await import(FB + 'firebase-firestore.js');
  const au = await import(FB + 'firebase-auth.js');
  const a = app.initializeApp(firebaseConfig);
  fb = { fs, au, db: fs.getFirestore(a), auth: au.getAuth(a) };
  return fb;
}

// ---------------- Local (modo de teste) ----------------
let memory = null;
function readLocal() {
  if (memory) return memory;
  try { const d = JSON.parse(localStorage.getItem(LS_KEY)); if (d && d.items && d.categories) return (memory = d); } catch (e) {}
  const d = defaultData(); writeLocal(d); return d;
}
function writeLocal(d) { memory = d; try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch (e) {} }

// ---------------- Leitura ----------------
export async function loadData() {
  if (MODE === 'local') {
    const d = readLocal();
    return { settings: { ...DEFAULT_SETTINGS, ...d.settings }, categories: d.categories, items: d.items };
  }
  const { fs, db } = await firebase();
  const [cs, is, sd] = await Promise.all([
    fs.getDocs(fs.collection(db, 'categories')),
    fs.getDocs(fs.collection(db, 'items')),
    fs.getDoc(fs.doc(db, 'config', 'settings')),
  ]);
  const categories = cs.docs.map(d => ({ ...d.data(), id: d.id }));
  const items = is.docs.map(d => ({ ...d.data(), id: d.id }));
  const empty = !categories.length && !items.length && !sd.exists();
  if (empty) { const d = defaultData(); return { ...d, empty: true }; }
  return { settings: { ...DEFAULT_SETTINGS, ...(sd.exists() ? sd.data() : {}) }, categories, items, empty: false };
}

// ---------------- Escrita genérica ----------------
async function put(coll, obj) {
  if (!obj.id) obj.id = uid();
  if (MODE === 'local') {
    const d = readLocal(); const arr = d[coll];
    const i = arr.findIndex(x => x.id === obj.id);
    if (i >= 0) arr[i] = obj; else arr.push(obj);
    writeLocal(d); return obj;
  }
  const { fs, db } = await firebase();
  const { id, ...data } = obj;
  await fs.setDoc(fs.doc(db, coll, id), data);
  return obj;
}
async function del(coll, id) {
  if (MODE === 'local') { const d = readLocal(); d[coll] = d[coll].filter(x => x.id !== id); writeLocal(d); return; }
  const { fs, db } = await firebase();
  await fs.deleteDoc(fs.doc(db, coll, id));
}

export const saveItem = it => put('items', it);
export const deleteItem = id => del('items', id);
export const saveCategory = c => put('categories', c);
export async function deleteCategory(id, items) {
  for (const it of items.filter(i => i.catId === id)) await del('items', it.id);
  await del('categories', id);
}
export async function saveSettings(s) {
  if (MODE === 'local') { const d = readLocal(); d.settings = s; writeLocal(d); return; }
  const { fs, db } = await firebase();
  await fs.setDoc(fs.doc(db, 'config', 'settings'), s);
}
export async function seedFirebase(d) {
  for (const c of d.categories) await saveCategory(c);
  for (const i of d.items) await saveItem(i);
  await saveSettings(d.settings);
}
export async function resetLocal() { memory = null; try { localStorage.removeItem(LS_KEY); } catch (e) {} }

// ---------------- Login ----------------
export async function onAuth(cb) {
  if (MODE === 'local') { cb({ email: 'modo de teste' }); return; }
  const { au, auth } = await firebase();
  au.onAuthStateChanged(auth, cb);
}
export async function login(email, pass) { const { au, auth } = await firebase(); return au.signInWithEmailAndPassword(auth, email, pass); }
export async function logout() { if (MODE === 'local') return; const { au, auth } = await firebase(); return au.signOut(auth); }

// ---------------- Utilidades ----------------
export const brl = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);

// Reduz uma foto escolhida no celular para caber no banco de dados.
export function resizeImage(file, max = 900, quality = 0.78) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}
