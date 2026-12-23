// Orvok Cortex : reçoit l'alerte chiffrée, la garde sur le téléphone, l'affiche au logo Orvok.
const base = () => new Promise((ok, ko) => { const r = indexedDB.open('orvok', 1); r.onupgradeneeded = () => r.result.createObjectStore('alertes', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let a; try { a = e.data.json(); } catch { a = { titre: 'Orvok Cortex', corps: 'Du nouveau.' }; } a.id ||= String(Date.now()); a.quand ||= Date.now();
  try { const d = await base(); await new Promise((ok) => { const t = d.transaction('alertes', 'readwrite'), s = t.objectStore('alertes'); s.put(a); const r = s.getAll(); r.onsuccess = () => r.result.sort((x, y) => y.quand - x.quand).slice(100).forEach((x) => s.delete(x.id)); t.oncomplete = t.onerror = ok; }); } catch { /* l'alerte s'affiche quand même */ }
  await self.registration.showNotification(a.titre, { body: a.corps || '', icon: 'logo.png', tag: a.id }); self.navigator.setAppBadge?.();
  for (const c of await self.clients.matchAll()) c.postMessage('neuf');
})()));
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil((async () => { const c = await self.clients.matchAll({ type: 'window' }); if (c[0]) return c[0].focus(); return self.clients.openWindow('./'); })()); });
