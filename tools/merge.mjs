// รวมเนื้อหาใหม่เข้าไฟล์วิชา: node tools/merge.mjs <ไฟล์ใหม่.js> <ชั้น> <วิชา>
// ไฟล์ใหม่ export LESSON และ MORE (การ์ดที่เพิ่ม) หรือ CARDS (ทั้งหมด สำหรับชั้นใหม่)
import fs from "fs";
const [src, g, s] = process.argv.slice(2);
const root = new URL("../public/data/", import.meta.url).pathname;
const { SUBJECTS, GRADES } = await import(root + "cards.js");
const n = await import(fs.realpathSync(src));
const target = `${root}${g}/${s}.js`;
const old = fs.existsSync(target) ? await import(target) : { CARDS: [] };
// รูปย่อ: การ์ด ["คำถาม", "เฉลย", "คำตอบ1|คำตอบ2"], บทเรียน ["หัวข้อ", "ข้อ 1", "ข้อ 2", ...]
const card = (c) => (Array.isArray(c) ? { q: c[0], a: c[1], accept: String(c[2] ?? c[1]).split("|") } : c);
const topic = (t) => (Array.isArray(t) ? { title: t[0], points: t.slice(1) } : t);
if (n.MORE && !fs.readFileSync(target, "utf8").includes("TODO_MORE")) throw new Error("รวมไปแล้ว ห้ามรวมซ้ำ");
const cards = (n.CARDS ?? [...old.CARDS, ...n.MORE]).map(card);
if (cards.length !== 100) throw new Error(`ได้ ${cards.length} การ์ด ต้องเป็น 100`);
n.LESSON.splice(0, n.LESSON.length, ...n.LESSON.map(topic));
const e = (x) => JSON.stringify(x);
const lesson = n.LESSON.map((t) => `  {\n    title: ${e(t.title)},\n    points: [\n${t.points.map((p) => `      ${e(p)},`).join("\n")}\n    ],\n  },`).join("\n");
const body = cards.map((c) => `  { q: ${e(c.q)}, a: ${e(c.a)}, accept: [${c.accept.map((x) => e(String(x))).join(", ")}] },`).join("\n");
fs.mkdirSync(`${root}${g}`, { recursive: true });
fs.writeFileSync(target, `// ${GRADES.find((x) => x.id === g).name} ${SUBJECTS.find((x) => x.id === s).name}\nexport const LESSON = [\n${lesson}\n];\n\nexport const CARDS = [\n${body}\n];\n`);
console.log(`${g}/${s}: ${cards.length} cards, ${n.LESSON.length} topics`);
