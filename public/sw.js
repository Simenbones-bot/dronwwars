/*
 * Service worker for Dronefabrikken: gjør at spillet kan startes uten nett
 * etter første besøk, slik en app kan.
 *
 * - Sider (index.html) hentes fra nettet først, så en ny versjon alltid vises
 *   når det er nett. Uten nett brukes den sist lagrede.
 * - Filene i /assets/ (skript, stil, fonter) har navn med innholdshash fra
 *   Vite, så de hentes fra lageret først. Andre filer (ikoner, manifest)
 *   hentes fra nettet først, med lageret som reserve.
 * - Når en ny side er hentet, ryddes skript og stil som den ikke lenger bruker.
 *
 * Lagringen av fremgangen (localStorage) berøres ikke.
 */
const LAGER = 'dronefabrikken-filer-1';

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(LAGER)
      .then((c) => c.add('/'))
      .catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((n) => n !== LAGER).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function rydd(side) {
  const tekst = await side.text(),
    c = await caches.open(LAGER);
  for (const r of await c.keys()) {
    const sti = new URL(r.url).pathname;
    if (/^\/assets\/.*\.(js|css)$/.test(sti) && !tekst.includes(sti)) await c.delete(r);
  }
}

async function side(req) {
  const c = await caches.open(LAGER);
  try {
    const res = await fetch(req);
    if (res.ok) {
      await c.put('/', res.clone());
      rydd(res.clone()).catch(() => {});
    }
    return res;
  } catch (e) {
    return (await c.match('/')) || Response.error();
  }
}

async function fil(req, hash) {
  const c = await caches.open(LAGER);
  if (hash) {
    const lagret = await c.match(req);
    if (lagret) return lagret;
  }
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') c.put(req, res.clone());
    return res;
  } catch (e) {
    return (await c.match(req)) || Response.error();
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') e.respondWith(side(req));
  else if (url.pathname !== '/sw.js') e.respondWith(fil(req, url.pathname.startsWith('/assets/')));
});
