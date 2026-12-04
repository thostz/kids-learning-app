// ตรวจ public/data/languages.js: node tools/lang/check.mjs [-w]
import fs from "fs";
import { ORDER, SET_SIZE } from "./cats.mjs";
const dir = new URL(".", import.meta.url).pathname;
const NEW = await import(dir + "../../public/data/languages.js?" + Date.now());
const OLD = await import("./old-languages.mjs");
const src = fs.readFileSync(dir + "../../public/app.js", "utf8");
const fn = src.slice(src.indexOf("function normalize"), src.indexOf("// ---------- เรียกครู AI"));
const { localCheck, normalize } = new Function(fn + "return { localCheck, normalize };")();
const bad = [], warn = [];
for (const L of NEW.LANGUAGES) {
  const cats = NEW.LANG_CARDS[L.id];
  const all = cats.flat();
  const oldQ = new Set(OLD.LANG_CARDS[L.id].flat().map((c) => c.q));
  const qs = new Map(), as = new Map();
  for (const c of all) {
    if (qs.has(c.q)) bad.push(`${L.id} คำซ้ำ: ${c.q}`); qs.set(c.q, 1);
    const k = normalize(c.a.replace(/\(.*?\)/g, ""));
    if (as.has(k)) bad.push(`${L.id} ความหมายซ้ำ: ${c.a} (${as.get(k)} / ${c.q})`); as.set(k, c.q);
  }
  for (const oc of OLD.LANG_CARDS[L.id].flat()) {
    const nc = all.find((c) => c.q === oc.q);
    if (JSON.stringify(nc) !== JSON.stringify(oc)) bad.push(`${L.id} การ์ดเดิมเปลี่ยน: ${oc.q}`);
  }
  cats.forEach((cards, ci) => {
    cards.forEach((c, i) => {
      if (!c.read || !c.a || !c.accept?.length) bad.push(`${L.id} ${c.q}: ข้อมูลไม่ครบ`);
      for (const a of c.accept) {
        if (!normalize(a)) bad.push(`${L.id} ${c.q}: accept "${a}" ว่างหลัง normalize`);
        if (!localCheck(c, a)) bad.push(`${L.id} ${c.q}: accept "${a}" ตรวจไม่ผ่าน`);
      }
      if (!localCheck(c, c.a)) bad.push(`${L.id} ${c.q}: เฉลย "${c.a}" ตรวจไม่ผ่าน`);
      cards.forEach((o, j) => {
        if (o === c || (oldQ.has(c.q) && oldQ.has(o.q))) return;
        const sameSet = Math.floor(i / SET_SIZE) === Math.floor(j / SET_SIZE);
        for (const a of [...o.accept, o.a]) if (localCheck(c, a))
          (sameSet ? bad : warn).push(`${L.id} [${NEW.CATEGORIES[ci].id} ชุด${Math.floor(i / SET_SIZE) + 1}${sameSet ? "" : " ต่างชุด"}] ${c.q} (${c.a}) รับ "${a}" ของ ${o.q}`);
      });
    });
  });
  console.log(L.id, "รวม", all.length);
}
console.log(ORDER.map((c) => { const i = NEW.CATEGORIES.findIndex((x) => x.id === c.id); return `${c.id}:${i < 0 ? 0 : NEW.LANG_CARDS.zh[i].length}/${c.size}`; }).join(" "));
console.log(`เตือนต่างชุด ${warn.length} จุด`);
if (process.argv[2] === "-w") console.log(warn.join("\n"));
console.log(bad.length ? `พบปัญหา ${bad.length} จุด:\n` + bad.join("\n") : "ผ่านทั้งหมด");
