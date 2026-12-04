// ตรวจไฟล์เนื้อหา: node tools/check-cards.mjs [ชั้น]
import fs from "fs";
const root = new URL("../public/", import.meta.url).pathname;
const { SUBJECTS, GRADES } = await import(root + "data/cards.js");
const src = fs.readFileSync(root + "app.js", "utf8");
const fn = src.slice(src.indexOf("function normalize"), src.indexOf("// ---------- เรียกครู AI"));
const { localCheck } = new Function(fn + "return { localCheck };")();
const only = process.argv[2];
let errors = 0;
const err = (m) => { errors++; console.log("  ✗ " + m); };
for (const g of GRADES) {
  if (only && g.id !== only) continue;
  const row = [];
  for (const s of SUBJECTS) {
    const f = `${root}data/${g.id}/${s.id}.js`;
    if (!fs.existsSync(f)) { row.push(`${s.id}:-`); continue; }
    const text = fs.readFileSync(f, "utf8");
    const { LESSON, CARDS } = await import(f);
    const where = `${g.id}/${s.id}`;
    if (text.includes("TODO_")) err(`${where}: ยังมี TODO`);
    if (!Array.isArray(LESSON) || LESSON.length < 4) err(`${where}: บทเรียน ${LESSON?.length} เรื่อง (ต้อง ≥4)`);
    for (const t of LESSON ?? []) if (!t.title || !Array.isArray(t.points) || t.points.length < 2 || t.points.some((p) => !p)) err(`${where}: บทเรียน "${t.title}" ไม่ครบ`);
    if (CARDS.length !== 100) err(`${where}: มี ${CARDS.length} การ์ด`);
    const seen = new Set();
    for (const c of CARDS) {
      if (!c.q || !c.a || !Array.isArray(c.accept) || !c.accept.length || c.accept.some((x) => !String(x).trim())) { err(`${where}: การ์ดไม่ครบ ${JSON.stringify(c)}`); continue; }
      const k = c.q.replace(/\s/g, "");
      if (seen.has(k)) err(`${where}: คำถามซ้ำ "${c.q}"`);
      seen.add(k);
      for (const x of c.accept) if (!localCheck(c, x)) err(`${where}: "${c.q}" ตอบ "${x}" แล้วตรวจไม่ผ่าน`);
      // โจทย์เลขล้วน เช่น "25 + 17 เท่ากับเท่าไร" คิดเลขตรวจเฉลยให้
      const m = c.q.match(/^([\d,.\s+\-×÷()]+?)\s*(?:=\s*\?|เท่ากับเท่าไร|มีค่าเท่าไร)\s*$/);
      if (m && /[+\-×÷]/.test(m[1])) {
        const v = Function(`return (${m[1].replace(/,/g, "").replace(/×/g, "*").replace(/÷/g, "/")})`)();
        if (Math.abs(Number(c.accept[0]) - v) > 1e-9) err(`${where}: "${c.q}" คิดได้ ${v} แต่เฉลย ${c.accept[0]}`);
      }
    }
    row.push(`${s.id}:${CARDS.length}/${LESSON.length}`);
  }
  console.log(`${g.name} ${row.join(" ")}`);
}
console.log(errors ? `พบปัญหา ${errors} จุด` : "ผ่านทั้งหมด");
process.exit(errors ? 1 : 0);
