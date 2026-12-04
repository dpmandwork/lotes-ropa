// Puerta de DAVESTUDIO: entrada con Google, base de datos (Firestore) y notificaciones (FCM).
// Expone window.claude.use('db' | 'comments') con la misma forma que usaba el edificio en Claude,
// para que el código de las plantas no tenga que cambiar.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithRedirect, signInWithPopup, getRedirectResult, onAuthStateChanged, signOut }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, collection, doc, query, orderBy, limit, where, onSnapshot, addDoc, updateDoc, setDoc, deleteDoc, getDoc }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getMessaging, getToken, onMessage, isSupported } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js';

const C = self.DS_CONFIG || {};
const $ = id => document.getElementById(id);
const puerta = $('puerta');
let resolver;
window.__dsListo = new Promise(r => (resolver = r));

function estado(modo, extra) {
  puerta.dataset.modo = modo;
  puerta.hidden = modo === 'dentro';
  if (extra !== undefined) $('pEstado').textContent = extra;
}

if (!C.firebase || !C.firebase.apiKey) {
  estado('sinconfig', 'La app todavía no está conectada a su base de datos.');
} else {
  const app = initializeApp(C.firebase);
  const auth = getAuth(app);
  const fs = getFirestore(app);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  // ---- Adaptador con la forma de la base de datos del edificio ----
  const qry = (ref, cons) => ({
    orderBy: (f, d) => qry(ref, [...cons, orderBy(f, d || 'asc')]),
    limit: n => qry(ref, [...cons, limit(n)]),
    where: (f, op, v) => qry(ref, [...cons, where(f, op, v)]),
    onSnapshot: (cb, err) => onSnapshot(query(ref, ...cons),
      s => cb({ docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })) }), err),
    add: data => addDoc(ref, data),
    doc: id => docApi(doc(ref, id))
  });
  const docApi = r => ({
    onSnapshot: (cb, err) => onSnapshot(r, d => cb({ exists: d.exists(), id: d.id, data: () => d.data() }), err),
    get: async () => { const d = await getDoc(r); return { exists: d.exists(), id: d.id, data: () => d.data() }; },
    update: x => updateDoc(r, x),
    set: x => setDoc(r, x),
    delete: () => deleteDoc(r)
  });
  const db = { collection: n => qry(collection(fs, n), []), doc: p => docApi(doc(fs, p)) };

  // "Avisar a Claude" pasa a ser una cola en la base de datos que los hilos revisan.
  const comments = {
    canSendToClaude: async () => 'available',
    anchorFor: async () => null,
    sendToClaude: async ({ text }) => addDoc(collection(fs, 'avisos_claude'),
      { texto: text, creado: new Date().toISOString(), estado: 'pendiente' })
  };

  window.claude = { use: name => window.__dsListo.then(() => ({ db, comments })[name] || null) };

  $('pEntrar').onclick = async () => {
    estado('cargando', 'Abriendo Google…');
    const prov = new GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    try { standalone ? await signInWithRedirect(auth, prov) : await signInWithPopup(auth, prov); }
    catch (e) {
      if (e && e.code === 'auth/popup-blocked') return signInWithRedirect(auth, prov);
      estado('login', 'No se pudo entrar. Inténtalo otra vez.');
    }
  };
  $('pSalir').onclick = () => signOut(auth);

  getRedirectResult(auth).catch(() => estado('login', 'No se pudo entrar. Inténtalo otra vez.'));

  onAuthStateChanged(auth, async u => {
    if (!u) return estado('login', 'Solo para David. Entra con tu cuenta de Google.');
    estado('cargando', 'Comprobando acceso…');
    try {
      await getDoc(doc(fs, 'config/acceso'));
      estado('dentro');
      resolver();
      prepararAvisos(app, fs, u, standalone);
    } catch (e) {
      $('pUid').textContent = u.uid;
      estado('noacceso', 'La cuenta ' + (u.email || '') + ' no tiene acceso a DAVESTUDIO.');
    }
  });
}

// ---- Notificaciones ----
async function prepararAvisos(app, fs, u, standalone) {
  const pill = $('avisos');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  let visto = false; try { visto = localStorage.getItem('ds_avisos_oculto') === '1'; } catch (e) {}
  const mostrar = (txt, accion) => {
    if (visto) return;
    $('avisosTxt').textContent = txt; pill.hidden = false;
    $('avisosSi').hidden = !accion; $('avisosSi').onclick = accion;
  };
  $('avisosNo').onclick = () => { pill.hidden = true; try { localStorage.setItem('ds_avisos_oculto', '1'); } catch (e) {} };

  if (!(await isSupported().catch(() => false)) || !('Notification' in window)) {
    if (ios && !standalone) mostrar('Para recibir avisos, añade DAVESTUDIO a tu pantalla de inicio.');
    return;
  }
  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const messaging = getMessaging(app);
  const guardar = async () => {
    try {
      const token = await getToken(messaging, C.vapidKey ? { vapidKey: C.vapidKey, serviceWorkerRegistration: reg } : { serviceWorkerRegistration: reg });
      if (token) await setDoc(doc(fs, 'dispositivos', token.slice(-40)),
        { token, uid: u.uid, creado: new Date().toISOString(), equipo: navigator.userAgent.slice(0, 120) });
      pill.hidden = true;
    } catch (e) { mostrar('No se pudieron activar los avisos. Inténtalo más tarde.'); }
  };
  if (Notification.permission === 'granted') guardar();
  else if (Notification.permission === 'default')
    mostrar('¿Quieres recibir avisos en el móvil?', async () => {
      const p = await Notification.requestPermission();
      if (p === 'granted') guardar(); else pill.hidden = true;
    });
  onMessage(messaging, p => {
    const n = p.notification || {}, d = p.data || {};
    const t = $('toast');
    t.textContent = (n.title || d.titulo || 'DAVESTUDIO') + ': ' + (n.body || d.texto || '');
    t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => (t.hidden = true), 6000);
  });
}

// Registro del service worker también sin avisos (para la copia sin conexión).
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => {});
