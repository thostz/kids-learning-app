// Service worker: เก็บไฟล์ของแอปไว้ในเครื่อง ให้เปิดได้แม้ไม่มีอินเทอร์เน็ต
// เปิดแอปจะได้ไฟล์จากเครื่องทันที แล้วโหลดเวอร์ชันใหม่มาเก็บไว้เบื้องหลัง (เห็นเวอร์ชันใหม่ในการเปิดครั้งถัดไป)
const CACHE = "kla-v3";
const APP_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./config.js",
  "./data/cards.js",
  "./data/languages.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];
// เนื้อหาทุกชั้นทุกวิชา (data/<ชั้น>/<วิชา>.js) เก็บไว้ทั้งหมดเพื่อให้เปิดได้ตอนออฟไลน์
const GRADE_IDS = ["p2", "p3", "p4", "p5", "p6", "m1", "m2", "m3"];
const SUBJECT_IDS = ["thai", "math", "science", "social", "health", "art", "work", "english"];
for (const g of GRADE_IDS) for (const s of SUBJECT_IDS) APP_FILES.push(`./data/${g}/${s}.js`);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  // ดูแลเฉพาะไฟล์ของแอปเอง (ไม่ยุ่งกับครู AI และฟอนต์จากภายนอก)
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      return (await network) || (req.mode === "navigate" && (await cache.match("./index.html"))) || Response.error();
    }),
  );
});
