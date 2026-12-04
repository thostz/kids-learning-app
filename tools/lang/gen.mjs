// สร้าง public/data/languages.js จาก cats.mjs + master.mjs + add/<id>.mjs + การ์ดเดิม (การ์ดเดิมใช้ทั้งใบ ไม่แก้)
// ใช้: node tools/lang/gen.mjs        (หมวดที่ยังไม่ครบจะเตือน)
import fs from "fs";
import { ORDER } from "./cats.mjs";
import { CATS } from "./master.mjs";
const dir = new URL(".", import.meta.url).pathname;
const old = await import("./old-languages.mjs");
const src = fs.readFileSync(dir + "old-languages.mjs", "utf8");
const LANGS = ["zh", "ko", "ja"];
const items = {};
for (const cat of ORDER) {
  const base = CATS.find((c) => c.id === cat.id)?.items || [];
  const f = `${dir}add/${cat.id}.mjs`;
  const extra = fs.existsSync(f) ? (await import(f)).default : [];
  items[cat.id] = [...base, ...extra];
  const n = items[cat.id].length;
  if (n !== cat.size) console.log(`  ⚠ ${cat.id}: ${n}/${cat.size}`);
}
const CATS_OUT = ORDER.filter((c) => items[c.id].length); // หมวดที่ยังไม่มีคำ ไม่ใส่
const out = {};
for (const [li, lang] of LANGS.entries()) {
  const oldCards = old.LANG_CARDS[lang].flat();
  const used = new Set();
  out[lang] = CATS_OUT.map((cat) => items[cat.id].map((it) => {
    const [a, ac] = it;
    const q = it[2 + li * 2], read = it[3 + li * 2];
    const ov = (it[8] || {})[lang] || {};
    const ex = oldCards.find((c) => c.q === q);
    if (ex) { used.add(q); return ex; }
    if (!q || !read || !ac) throw new Error(`${lang} ${cat.id} "${a}": ไม่มีคำ คำอ่าน หรือ accept`);
    return { q, read, a: ov.a || a, accept: (ov.ac || ac).split("|") };
  }));
  const missing = oldCards.filter((c) => !used.has(c.q));
  if (missing.length) throw new Error(`${lang} การ์ดเดิมไม่ได้ใช้: ${missing.map((c) => c.q)}`);
}
const total = out.zh.flat().length;
const languagesBlock = src.slice(src.indexOf("export const LANGUAGES"), src.indexOf("export const LANG_CARDS"));
const card = (c) => `      { q: ${JSON.stringify(c.q)}, read: ${JSON.stringify(c.read)}, a: ${JSON.stringify(c.a)}, accept: ${JSON.stringify(c.accept).replace(/","/g, '", "')} },`;
const js = `// การ์ดภาษาต่างประเทศ (จีน เกาหลี ญี่ปุ่น) ภาษาละ ${total} ใบ แบ่งเป็น ${CATS_OUT.length} หมวด เรียงจากหมวดง่ายไปยาก
// การ์ด: q = คำในภาษานั้น, read = คำอ่านเป็นภาษาไทย, a = ความหมายภาษาไทย, accept = คำตอบที่ยอมรับ
// LANG_CARDS[ภาษา][i] คือการ์ดของหมวด CATEGORIES[i] หมวดที่มีมากกว่า 20 คำ แอปจะแบ่งเป็นชุดละ 20 คำตามลำดับ
// ตรวจคำตอบแบบเทียบกับ accept (ไม่ใช้ครู AI)

export const CATEGORIES = [
${CATS_OUT.map((c) => `  { id: "${c.id}", name: "${c.name}", icon: "${c.icon}" },`).join("\n")}
];

${languagesBlock}export const LANG_CARDS = {
${LANGS.map((lang) => `  ${lang}: [\n${CATS_OUT.map((cat, i) => `    // ${cat.icon} ${cat.name}\n    [\n${out[lang][i].map(card).join("\n")}\n    ],`).join("\n")}\n  ],`).join("\n")}
};
`;
fs.writeFileSync(dir + "../../public/data/languages.js", js);
console.log("เขียนแล้ว", LANGS.map((l) => `${l}:${out[l].flat().length}`).join(" "));
