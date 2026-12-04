import { SUBJECTS, GRADES } from "./data/cards.js";
import { CATEGORIES, LANGUAGES, LANG_CARDS } from "./data/languages.js";
import { AI_URL } from "./config.js";

const QUIZ_LENGTH = 5;
const app = document.getElementById("app");
const whoEl = document.getElementById("who");

// ---------- ข้อมูลที่จำไว้ในเครื่อง ----------
const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem("kla." + key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem("kla." + key, JSON.stringify(value));
  },
};

// ปุ่ม "ภาษาต่างประเทศ" อยู่แถวเดียวกับปุ่มเลือกชั้น
const FOREIGN = { id: "lang", name: "ภาษาต่างประเทศ" };
const currentGrade = () => (state.grade === FOREIGN.id ? FOREIGN : GRADES.find((g) => g.id === state.grade));

const state = {
  name: store.get("name", ""),
  grade: store.get("grade", ""),
};

// ---------- ตัวช่วยสร้าง DOM (ใช้ textContent เสมอ ปลอดภัยกับข้อความจาก AI/ผู้ใช้) ----------
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

function render(...nodes) {
  stopSpeaking();
  app.replaceChildren(...nodes);
  window.scrollTo(0, 0);
  const grade = currentGrade();
  whoEl.textContent = state.name || grade ? `👦 ${state.name || "นักเรียน"} ${grade ? "· " + grade.name : ""}` : "";
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- เสียงพูด (อ่านออกเสียง) ----------
const canSpeak = "speechSynthesis" in window;

function pickVoice(lang) {
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => v.lang === lang) || voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
}

// queue = true: พูดต่อจากประโยคที่กำลังพูดอยู่ (ไม่ตัดเสียงเดิม)
function speak(text, lang = "th-TH", queue = false) {
  if (!canSpeak || !text) return;
  if (!queue) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.9;
  const voice = pickVoice(lang);
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}

function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel();
}

function speakButton(getText, label = "🔊 ฟัง", getLang = () => "th-TH") {
  if (!canSpeak) return null;
  return h("button", { class: "speak-btn", type: "button", onclick: (e) => { e.stopPropagation(); speak(getText(), getLang()); } }, label);
}

// ---------- ฟังเสียง (ตอบด้วยการพูด) ----------
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function micButton(input, lang) {
  if (!Recognition) return null;
  const btn = h("button", { class: "mic-btn", type: "button", title: "กดแล้วพูดคำตอบ", "aria-label": "พูดคำตอบ" }, "🎤");
  let rec = null;
  btn.addEventListener("click", () => {
    if (rec) {
      rec.stop();
      return;
    }
    stopSpeaking();
    rec = new Recognition();
    rec.lang = lang;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    btn.classList.add("listening");
    rec.onresult = (e) => {
      input.value = Array.from(e.results).map((r) => r[0].transcript).join("");
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") alert("ยังไม่ได้อนุญาตให้ใช้ไมค์ ลองกดอนุญาตในเบราว์เซอร์ก่อนนะ");
    };
    rec.onend = () => {
      btn.classList.remove("listening");
      rec = null;
    };
    rec.start();
  });
  return btn;
}

function answerLang(card) {
  return /^[a-z\s]+$/i.test(card.accept?.[0] ?? "") ? "en-US" : "th-TH";
}

// ---------- ตรวจคำตอบแบบไม่มี AI ----------
function normalize(s) {
  return String(s)
    .toLowerCase()
    .replace(/(ครับ|ค่ะ|คะ|นะ|จ้ะ|จ้า)/g, "")
    .replace(/[\s.,!?'"()\-–—:;]/g, "")
    .replace(/[๐-๙]/g, (d) => "๐๑๒๓๔๕๖๗๘๙".indexOf(d));
}

function localCheck(card, answer) {
  const ans = normalize(answer);
  if (!ans) return false;
  const numbers = ans.match(/\d+/g) || [];
  return card.accept.some((acc) => {
    const a = normalize(acc);
    if (/^\d+$/.test(a)) return numbers.includes(a);
    return ans.includes(a);
  });
}

// ---------- เรียกครู AI (Cloudflare Worker) ----------
async function askAI(payload) {
  if (!AI_URL) return { ai: false, reason: "ยังไม่ได้ตั้งค่าครู AI" };
  try {
    const res = await fetch(AI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ai: false, reason: "ครู AI ขัดข้อง" };
    return await res.json();
  } catch {
    return { ai: false, reason: "ติดต่อครู AI ไม่ได้" };
  }
}

// ---------- หน้าแรก ----------
function homeScreen() {
  const nameInput = h("input", {
    class: "name-input",
    placeholder: "ชื่อเล่นของหนู",
    value: state.name,
    maxlength: 20,
    oninput: (e) => {
      state.name = e.target.value.trim();
      store.set("name", state.name);
    },
  });

  const gradeRow = h(
    "div",
    { class: "row" },
    GRADES.map((g) =>
      h(
        "button",
        {
          class: "grade-btn" + (state.grade === g.id ? " active" : ""),
          type: "button",
          onclick: () => {
            state.grade = g.id;
            store.set("grade", g.id);
            homeScreen();
          },
        },
        g.name,
      ),
    ),
    h(
      "button",
      {
        class: "grade-btn" + (state.grade === FOREIGN.id ? " active" : ""),
        type: "button",
        onclick: () => {
          state.grade = FOREIGN.id;
          store.set("grade", FOREIGN.id);
          homeScreen();
        },
      },
      "🌏 " + FOREIGN.name,
    ),
  );

  const tiles = state.grade === FOREIGN.id ? LANGUAGES : SUBJECTS;
  const open = state.grade === FOREIGN.id ? languageScreen : subjectScreen;
  const subjects = state.grade
    ? h(
        "div",
        { class: "subject-grid" },
        tiles.map((s) =>
          h(
            "button",
            { class: "subject-tile", type: "button", style: `background:${s.color}`, onclick: () => open(s) },
            h("span", { class: "icon" }, s.icon),
            s.name,
          ),
        ),
      )
    : h("p", { class: "note" }, "เลือกชั้นเรียนก่อน แล้ววิชาต่าง ๆ จะปรากฏ");

  render(
    h("h1", {}, "ห้องเรียนสนุก 🎒"),
    h("p", { class: "lead" }, "ทบทวนบทเรียนด้วยแฟลชการ์ด ถาม-ตอบ ฟังเสียง และให้ครู AI ช่วยตรวจ"),
    h("div", { class: "panel" }, h("h2", {}, "หนูชื่ออะไร?"), h("div", { class: "row" }, nameInput)),
    h("div", { class: "panel" }, h("h2", {}, "เรียนชั้นไหน?"), gradeRow),
    state.grade ? h("h2", {}, state.grade === FOREIGN.id ? "เลือกภาษา" : "เลือกวิชา") : null,
    subjects,
    h("div", { class: "spacer" }),
    h("div", { class: "row center" }, h("button", { class: "btn secondary", type: "button", onclick: historyScreen }, "🏆 ดูคะแนนที่ผ่านมา")),
  );
}

// ---------- ภาษาต่างประเทศ: เลือกหมวด (เรียงจากง่ายไปยาก) ----------
function languageScreen(language) {
  render(
    h("h1", {}, `${language.icon} ${language.name}`),
    h("p", { class: "lead" }, "เลือกหมวดที่อยากฝึก หมวดเรียงจากง่ายไปยาก"),
    h(
      "div",
      { class: "mode-grid" },
      CATEGORIES.map((cat, i) =>
        h(
          "button",
          {
            class: "mode-tile",
            type: "button",
            onclick: () => setScreen(language, cat, LANG_CARDS[language.id][i]),
          },
          h("div", { class: "icon" }, cat.icon),
          h("strong", {}, cat.name),
          h("span", {}, setInfo(LANG_CARDS[language.id][i].length)),
        ),
      ),
    ),
  );
}

// ---------- ภาษาต่างประเทศ: หมวดที่มีหลายคำ แบ่งเป็นชุดละ SET_SIZE คำ ----------
const SET_SIZE = 20;
const setInfo = (n) => (n > SET_SIZE ? `${n} คำ · ${Math.ceil(n / SET_SIZE)} ชุด` : `${n} คำ`);

function setScreen(language, cat, cards) {
  const open = (setCards, label) =>
    subjectScreen({ ...language, name: `${language.name}: ${cat.name}${label}`, cards: setCards, ordered: true, noAI: true });
  if (cards.length <= SET_SIZE) return open(cards, "");
  const sets = [];
  for (let start = 0; start < cards.length; start += SET_SIZE) sets.push(start);
  render(
    h("h1", {}, `${language.icon} ${cat.icon} ${cat.name}`),
    h("p", { class: "lead" }, `แบ่งเป็นชุดละ ${SET_SIZE} คำ เริ่มจากชุดที่ 1 แล้วค่อยขยับไปนะ`),
    h(
      "div",
      { class: "mode-grid" },
      sets.map((start, k) => {
        const end = Math.min(start + SET_SIZE, cards.length);
        return h(
          "button",
          { class: "mode-tile", type: "button", onclick: () => open(cards.slice(start, end), ` ชุดที่ ${k + 1}`) },
          h("div", { class: "icon" }, cat.icon),
          h("strong", {}, `ชุดที่ ${k + 1}`),
          h("span", {}, `คำที่ ${start + 1}–${end}`),
        );
      }),
    ),
    h("div", { class: "row center" }, h("button", { class: "btn secondary", type: "button", onclick: () => languageScreen(language) }, "กลับ")),
  );
}

// ---------- โหลดเนื้อหาวิชา (data/<ชั้น>/<วิชา>.js) เฉพาะตอนเปิดวิชานั้น ----------
function loadSubject(gradeId, subjectId) {
  return import(`./data/${gradeId}/${subjectId}.js`);
}

// ---------- เลือกโหมด ----------
// subject.cards มีแล้ว = โหลดเนื้อหาแล้ว หรือเป็นภาษาต่างประเทศ (เรียงง่ายไปยาก ordered, ตรวจแบบเทียบเฉลย noAI)
async function subjectScreen(subject) {
  if (!subject.cards) {
    render(h("p", { class: "thinking" }, "กำลังเปิดบทเรียน..."));
    try {
      const data = await loadSubject(state.grade, subject.id);
      subject = { ...subject, cards: data.CARDS, lesson: data.LESSON };
    } catch {
      render(
        h("h1", {}, `${subject.icon} ${subject.name}`),
        h("p", { class: "note" }, "เปิดบทเรียนนี้ไม่ได้ ลองต่ออินเทอร์เน็ตแล้วเปิดใหม่อีกครั้งนะ"),
      );
      return;
    }
  }
  const cards = subject.cards;
  render(
    h("h1", {}, `${subject.icon} ${subject.name}`),
    h("p", { class: "lead" }, `มีการ์ด ${cards.length} ใบ`),
    h(
      "div",
      { class: "mode-grid" },
      subject.lesson?.length
        ? h(
            "button",
            { class: "mode-tile", type: "button", onclick: () => lessonScreen(subject) },
            h("div", { class: "icon" }, "📚"),
            h("strong", {}, "อ่านบทเรียน"),
            h("span", {}, `สรุปเนื้อหา ${subject.lesson.length} เรื่อง กดฟังได้`),
          )
        : null,
      h(
        "button",
        { class: "mode-tile", type: "button", onclick: () => flashcardScreen(subject, subject.ordered ? cards : shuffle(cards)) },
        h("div", { class: "icon" }, "🃏"),
        h("strong", {}, "แฟลชการ์ด"),
        h("span", {}, "ดูคำถาม แตะเพื่อพลิกดูคำตอบ ฟังเสียงได้"),
      ),
      h(
        "button",
        { class: "mode-tile", type: "button", onclick: () => quizScreen(subject, shuffle(cards).slice(0, QUIZ_LENGTH)) },
        h("div", { class: "icon" }, "🎤"),
        h("strong", {}, "ทดสอบ ถาม-ตอบ"),
        h("span", {}, subject.noAI ? "ฟังคำศัพท์ ตอบความหมายภาษาไทยด้วยการพิมพ์หรือพูด แล้วรับคะแนน" : "ฟังคำถาม ตอบด้วยการพิมพ์หรือพูด ครู AI ให้คะแนนและถามต่อ"),
      ),
    ),
  );
}

// ---------- อ่านบทเรียน ----------
function lessonScreen(subject) {
  const topicText = (t) => [t.title, ...t.points].join(" ");
  render(
    h("h1", {}, `📚 ${subject.name}`),
    h("p", { class: "lead" }, "อ่านสรุปเนื้อหา แล้วไปทบทวนด้วยแฟลชการ์ดหรือแบบทดสอบ"),
    ...subject.lesson.map((t, i) =>
      h(
        "div",
        { class: "panel lesson" },
        h("div", { class: "row" }, h("h2", {}, `${i + 1}. ${t.title}`), speakButton(() => topicText(t))),
        h("ul", {}, t.points.map((pt) => h("li", {}, pt))),
      ),
    ),
    h(
      "div",
      { class: "row center" },
      h("button", { class: "btn good", type: "button", onclick: () => flashcardScreen(subject, shuffle(subject.cards)) }, "🃏 ไปทำแฟลชการ์ด"),
      h("button", { class: "btn secondary", type: "button", onclick: () => subjectScreen(subject) }, "กลับ"),
    ),
  );
}

// ---------- แฟลชการ์ด ----------
function flashcardScreen(subject, cards, index = 0, known = 0) {
  if (index >= cards.length) {
    render(
      h("h1", {}, "เก่งมาก! 🎉"),
      h("div", { class: "panel" }, h("div", { class: "big-score" }, `จำได้ ${known} / ${cards.length} ใบ`)),
      h(
        "div",
        { class: "row center" },
        h("button", { class: "btn", type: "button", onclick: () => flashcardScreen(subject, subject.ordered ? cards : shuffle(cards)) }, "🔁 เล่นอีกรอบ"),
        h("button", { class: "btn good", type: "button", onclick: () => quizScreen(subject, shuffle(cards).slice(0, QUIZ_LENGTH)) }, "🎤 ไปทดสอบ"),
        h("button", { class: "btn secondary", type: "button", onclick: () => subjectScreen(subject) }, "กลับ"),
      ),
    );
    return;
  }

  const card = cards[index];
  const qLang = subject.lang || "th-TH";
  const box = h(
    "div",
    { class: "flashcard", role: "button", tabindex: 0, "aria-label": "แตะเพื่อพลิกการ์ด" },
    h(
      "div",
      { class: "flashcard-inner" },
      h("div", { class: "face front" }, card.q, card.read ? h("div", { class: "reading" }, `อ่านว่า ${card.read}`) : null, h("div", { class: "hint" }, "แตะเพื่อดูคำตอบ")),
      h("div", { class: "face back" }, card.a, h("div", { class: "hint" }, "แตะเพื่อดูคำถาม")),
    ),
  );
  const flip = () => {
    box.classList.toggle("flipped");
    if (box.classList.contains("flipped")) speak(card.a);
    else speak(card.q, qLang);
  };
  box.addEventListener("click", flip);
  box.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      flip();
    }
  });

  render(
    h("div", { class: "row" }, h("h2", {}, `${subject.icon} แฟลชการ์ด`), h("span", { class: "progress" }, `ใบที่ ${index + 1} / ${cards.length}`)),
    box,
    h(
      "div",
      { class: "row center" },
      speakButton(
        () => (box.classList.contains("flipped") ? card.a : card.q),
        undefined,
        () => (box.classList.contains("flipped") ? "th-TH" : qLang),
      ),
      h("button", { class: "btn secondary", type: "button", onclick: () => flashcardScreen(subject, cards, index + 1, known) }, "↺ ยังไม่แน่ใจ"),
      h("button", { class: "btn good", type: "button", onclick: () => flashcardScreen(subject, cards, index + 1, known + 1) }, "✓ จำได้แล้ว"),
    ),
  );
  speak(card.q, qLang);
}

// ---------- ทดสอบ ถาม-ตอบ ----------
function quizScreen(subject, cards) {
  const grade = currentGrade();
  const qLang = subject.lang || "th-TH";
  const results = [];
  let index = 0;

  function showQuestion() {
    if (index >= cards.length) return finish();
    const card = cards[index];
    const input = h("input", { class: "answer-input", placeholder: "พิมพ์คำตอบ หรือกด 🎤 แล้วพูด", autocomplete: "off" });
    const submit = h("button", { class: "btn", type: "button" }, "ส่งคำตอบ");
    const area = h("div", {});
    const form = h("div", { class: "row" }, input, micButton(input, answerLang(card)), submit);

    const onSubmit = async () => {
      const answer = input.value.trim();
      if (!answer) {
        input.focus();
        return;
      }
      input.disabled = true;
      submit.disabled = true;
      area.replaceChildren(h("p", { class: "thinking" }, "🤔 ครูกำลังตรวจคำตอบ..."));

      const ai = subject.noAI ? { ai: false } : await askAI({
        kind: "main",
        grade: grade?.name,
        subject: subject.name,
        question: card.q,
        expected: card.a,
        answer,
      });

      let correct, score, feedback, followUp, note;
      if (ai.ai) {
        ({ correct, score, feedback, followUp } = ai);
      } else {
        correct = localCheck(card, answer);
        score = correct ? 10 : 0;
        feedback = correct ? `ถูกต้อง! คำตอบคือ ${card.a}` : `ยังไม่ถูกนะ คำตอบที่ถูกคือ ${card.a}`;
        followUp = "";
        note = subject.noAI ? null : `ตรวจแบบธรรมดา (${ai.reason || "ไม่ได้ใช้ AI"})`;
      }
      const result = { q: card.q, answer, correct, score, bonus: 0 };
      results.push(result);

      area.replaceChildren(resultBox(correct, score, feedback, note));
      speak(feedback);

      if (followUp) {
        area.append(followUpBox(card, answer, followUp, result, () => area.append(nextButton())));
      } else {
        area.append(nextButton());
      }
    };

    submit.addEventListener("click", onSubmit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") onSubmit();
    });

    render(
      h("div", { class: "row" }, h("h2", {}, `${subject.icon} ทดสอบ`), h("span", { class: "progress" }, `ข้อ ${index + 1} / ${cards.length}`)),
      h(
        "div",
        { class: "panel" },
        subject.noAI ? h("p", { class: "note" }, "คำนี้แปลว่าอะไร?") : null,
        h("div", { class: "row" }, h("div", { class: "question" }, card.q), speakButton(() => card.q, undefined, () => qLang)),
        card.read ? h("p", { class: "reading" }, `อ่านว่า ${card.read}`) : null,
        form,
        area,
      ),
    );
    speak(card.q, qLang);
    input.focus();
  }

  function resultBox(correct, score, feedback, note) {
    return h(
      "div",
      { class: "result " + (correct ? "good" : "bad") },
      h("span", { class: "score" }, `${score}/10`),
      h("div", { class: "title" }, correct ? "✅ ถูกต้อง!" : "💪 ลองดูใหม่นะ"),
      h("div", {}, feedback),
      note ? h("div", { class: "note" }, note) : null,
    );
  }

  function followUpBox(card, prevAnswer, question, result, done) {
    const input = h("input", { class: "answer-input", placeholder: "ตอบคำถามต่อ (ได้คะแนนโบนัส)", autocomplete: "off" });
    const submit = h("button", { class: "btn", type: "button" }, "ตอบ");
    const skip = h("button", { class: "btn secondary", type: "button" }, "ข้าม");
    const out = h("div", {});
    const box = h(
      "div",
      { class: "followup" },
      h("div", { class: "row" }, h("strong", {}, "🧑‍🏫 ครู AI ถามต่อ:"), speakButton(() => question)),
      h("div", { class: "question" }, question),
      h("div", { class: "row" }, input, micButton(input, answerLang(card)), submit, skip),
      out,
    );
    speak(question, "th-TH", true);

    const finishBox = () => {
      input.disabled = true;
      submit.disabled = true;
      skip.disabled = true;
      done();
    };
    skip.addEventListener("click", finishBox);

    const onSubmit = async () => {
      const answer = input.value.trim();
      if (!answer) {
        input.focus();
        return;
      }
      input.disabled = true;
      submit.disabled = true;
      skip.disabled = true;
      out.replaceChildren(h("p", { class: "thinking" }, "🤔 ครูกำลังตรวจ..."));
      const ai = await askAI({
        kind: "followup",
        grade: GRADES.find((g) => g.id === state.grade)?.name,
        subject: "",
        question,
        answer,
        previousQuestion: card.q,
        previousAnswer: prevAnswer,
      });
      if (ai.ai) {
        result.bonus = Math.round(ai.score / 2);
        out.replaceChildren(
          resultBox(ai.correct, ai.score, ai.feedback),
          h("p", { class: "note" }, `ได้คะแนนโบนัส +${result.bonus} ⭐`),
        );
        speak(ai.feedback);
      } else {
        out.replaceChildren(h("p", { class: "note" }, `ตรวจคำถามต่อไม่ได้ตอนนี้ (${ai.reason})`));
      }
      done();
    };
    submit.addEventListener("click", onSubmit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !submit.disabled) onSubmit();
    });
    return box;
  }

  function nextButton() {
    const last = index === cards.length - 1;
    return h(
      "div",
      { class: "row center", style: "margin-top:16px" },
      h("button", { class: "btn good big", type: "button", onclick: () => { index++; showQuestion(); } }, last ? "ดูคะแนน 🏁" : "ข้อต่อไป ➜"),
    );
  }

  function finish() {
    const score = results.reduce((s, r) => s + r.score, 0);
    const bonus = results.reduce((s, r) => s + r.bonus, 0);
    const max = results.length * 10;
    const pct = max ? score / max : 0;
    const stars = pct >= 0.9 ? 3 : pct >= 0.6 ? 2 : pct >= 0.3 ? 1 : 0;

    const history = store.get("history", []);
    history.unshift({
      name: state.name || "นักเรียน",
      grade: grade?.name ?? "",
      subject: subject.name,
      score,
      max,
      bonus,
      date: new Date().toISOString(),
    });
    store.set("history", history.slice(0, 100));

    const message = stars === 3 ? "สุดยอดไปเลย!" : stars === 2 ? "เก่งมาก!" : stars === 1 ? "ดีแล้ว ฝึกอีกนิดนะ" : "ไม่เป็นไร ลองใหม่นะ";
    render(
      h("h1", {}, `${subject.icon} สรุปคะแนน`),
      h(
        "div",
        { class: "panel" },
        h("div", { class: "stars" }, "⭐".repeat(stars) + "☆".repeat(3 - stars)),
        h("div", { class: "big-score" }, `${score} / ${max}`),
        bonus ? h("p", { class: "note", style: "text-align:center" }, `โบนัสจากคำถามต่อ +${bonus} ⭐`) : null,
        h("p", { style: "text-align:center;font-size:1.3rem" }, message),
      ),
      h(
        "div",
        { class: "panel" },
        h("h2", {}, "ทบทวนคำตอบ"),
        results.map((r) => h("p", {}, `${r.correct ? "✅" : "❌"} ${r.q} — ตอบว่า "${r.answer}" (${r.score}/10)`)),
      ),
      h(
        "div",
        { class: "row center" },
        h("button", { class: "btn", type: "button", onclick: () => quizScreen(subject, shuffle(subject.cards).slice(0, QUIZ_LENGTH)) }, "🔁 ทดสอบอีกครั้ง"),
        h("button", { class: "btn secondary", type: "button", onclick: () => subjectScreen(subject) }, "กลับ"),
      ),
    );
    speak(`ได้ ${score} คะแนน จาก ${max} คะแนน ${message}`);
  }

  showQuestion();
}

// ---------- ประวัติคะแนน ----------
function historyScreen() {
  const history = store.get("history", []);
  render(
    h("h1", {}, "🏆 คะแนนที่ผ่านมา"),
    history.length
      ? h(
          "div",
          { class: "panel" },
          h(
            "table",
            { class: "history" },
            h("thead", {}, h("tr", {}, h("th", {}, "วันที่"), h("th", {}, "ชื่อ"), h("th", {}, "ชั้น"), h("th", {}, "วิชา"), h("th", {}, "คะแนน"))),
            h(
              "tbody",
              {},
              history.map((r) =>
                h(
                  "tr",
                  {},
                  h("td", {}, new Date(r.date).toLocaleDateString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })),
                  h("td", {}, r.name),
                  h("td", {}, r.grade),
                  h("td", {}, r.subject),
                  h("td", {}, `${r.score}/${r.max}${r.bonus ? ` (+${r.bonus}⭐)` : ""}`),
                ),
              ),
            ),
          ),
        )
      : h("p", { class: "note" }, "ยังไม่มีคะแนน ลองทำแบบทดสอบดูนะ"),
  );
}

document.getElementById("homeBtn").addEventListener("click", homeScreen);
if (canSpeak) speechSynthesis.getVoices(); // ให้เบราว์เซอร์โหลดรายชื่อเสียงไว้ก่อน
homeScreen();

// ติดตั้งเป็นแอปและใช้ออฟไลน์ได้ (PWA)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((err) => console.warn("service worker:", err));
}
