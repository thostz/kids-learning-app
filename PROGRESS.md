# งานค้าง (ลบไฟล์นี้และ tools/ ก่อนส่ง PR)

ผู้ใช้สั่ง (5 ธ.ค.): ภาษาต่างประเทศ เพิ่มอีกภาษาละ 1000 คำ (รวมภาษาละ 1230), เพิ่มหมวดใหม่ด้วย, หมวดใหญ่แบ่งชุดละ 20 คำ
ทำในสาขา more-grades เดิม การ์ดเดิม 30 ใบต่อภาษาห้ามแก้

- หมวดและจำนวนเป้าหมาย: tools/lang/cats.mjs
- คำของแต่ละหมวด = tools/lang/master.mjs (230 คำแรก) + tools/lang/add/<หมวด>.mjs (export default [...] รูปแบบเดียวกับ master)
- สร้างไฟล์: node tools/lang/gen.mjs  แล้วตรวจ: node tools/lang/check.mjs (ต้อง "ผ่านทั้งหมด")
- หน้าเลือกชุด (setScreen) ใน public/app.js ทำแล้ว
- ทดสอบเบราว์เซอร์: scratchpad e2e-lang.cjs (ต้องแก้ให้กดเข้าชุด)
- หมวดที่เสร็จแล้ว: greet num family animal color fruit veg food body clothes home school vehicle place job time nature sport direction question country tech
