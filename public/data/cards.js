// รายชื่อวิชาและชั้นเรียน
// เนื้อหาแต่ละวิชาอยู่ในไฟล์ data/<ชั้น>/<วิชา>.js เช่น data/p2/math.js
// แต่ละไฟล์มี LESSON (บทเรียนให้อ่าน) และ CARDS (การ์ด ใช้ทั้งแฟลชการ์ดและแบบทดสอบ)
// LESSON: [{ title: หัวข้อ, points: [ใจความสั้น ๆ, ...] }]
// CARDS: [{ q: คำถาม, a: เฉลย (แสดงและส่งให้ AI), accept: [คำตอบที่ยอมรับเมื่อตรวจแบบไม่มี AI] }]

export const SUBJECTS = [
  { id: "thai", name: "ภาษาไทย", icon: "📖", color: "#ff8a65" },
  { id: "math", name: "คณิตศาสตร์", icon: "🔢", color: "#4fc3f7" },
  { id: "science", name: "วิทยาศาสตร์", icon: "🔬", color: "#81c784" },
  { id: "social", name: "สังคมศึกษา", icon: "🌏", color: "#ffd54f" },
  { id: "health", name: "สุขศึกษาและพลศึกษา", icon: "⚽", color: "#e57373" },
  { id: "art", name: "ศิลปะ", icon: "🎨", color: "#ba68c8" },
  { id: "work", name: "การงานอาชีพ", icon: "🛠️", color: "#a1887f" },
  { id: "english", name: "ภาษาอังกฤษ", icon: "🔤", color: "#7986cb" },
];

export const GRADES = [
  { id: "p2", name: "ป.2" },
  { id: "p3", name: "ป.3" },
  { id: "p4", name: "ป.4" },
  { id: "p5", name: "ป.5" },
  { id: "p6", name: "ป.6" },
  { id: "m1", name: "ม.1" },
  { id: "m2", name: "ม.2" },
  { id: "m3", name: "ม.3" },
];
