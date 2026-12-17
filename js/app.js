/* Physics School: all views live in index.html (hash router) */
let ME = null, PROFILE = null;

function h(tag, o, ...kids) {
  const e = document.createElement(tag);
  if (typeof o === "string") e.textContent = o;
  else if (o) for (const k in o) {
    if (k === "class") e.className = o[k];
    else if (k.startsWith("on")) e[k] = o[k];
    else e.setAttribute(k, o[k]);
  }
  kids.flat().forEach(c => e.append(c));
  return e;
}
function view(title, ...nodes) {
  document.getElementById("app").replaceChildren(
    h("div", {class: "page"}, h("a", {class: "back", href: "#/"}, "← Menu"), h("h2", title), ...nodes));
}
const opt = (arr) => arr.map(([v, l]) => h("option", {value: v}, l));

/* ---------- Lessons ---------- */
async function vLessons() {
  const box = h("div", "Loading..."); view("My lessons", box);
  const {data: ls, error} = await db.from("lessons").select("id,title,term_id,position").order("term_id").order("position");
  if (error) return box.textContent = error.message;
  const {data: pr} = await db.from("lesson_progress").select("lesson_id").eq("student_id", ME.id).eq("completed", true);
  const done = new Set((pr || []).map(p => p.lesson_id));
  box.replaceChildren(...[1, 2, 3].map(t => {
    const x = ls.filter(l => l.term_id === t);
    return h("div", {class: "card"}, h("h3", "Trimester " + t),
      x.length ? x.map(l => h("a", {class: "row", href: "#/lesson/" + l.id}, (done.has(l.id) ? "✅ " : "▶ ") + l.title))
               : h("p", "No lessons yet."));
  }));
}

function embed(u) {
  const m = (u || "").match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
  return m ? "https://www.youtube-nocookie.com/embed/" + m[1] : null;
}

async function vLesson(id) {
  const box = h("div", "Loading..."); view("Lesson", box);
  const {data: l, error} = await db.from("lessons").select("*").eq("id", id).single();
  if (error || !l) return box.textContent = "Lesson not found.";
  const em = embed(l.video_url);
  const done = h("button", {onclick: async () => {
    const {error} = await db.from("lesson_progress").upsert({student_id: ME.id, lesson_id: id, completed: true});
    done.textContent = error ? error.message : "✅ Completed";
  }}, "Mark as completed");
  const quiz = h("div", "Loading quiz...");
  box.replaceChildren(h("h3", l.title),
    em ? h("iframe", {class: "video", src: em, allowfullscreen: ""}) : h("p", "No video yet."),
    h("div", {class: "card notes"}, l.notes || l.description || ""),
    done, h("div", {class: "card"}, h("h3", "Quiz"), quiz));
  loadQuiz(id, quiz);
}

async function loadQuiz(lid, box) {
  const {data, error} = await db.from("quizzes").select("id,questions(id,text,options,correct_answer)").eq("lesson_id", lid).limit(1);
  if (error) return box.textContent = error.message;
  const qs = ((data[0] && data[0].questions) || []).sort((a, b) => a.id - b.id);
  if (!qs.length) return box.textContent = "No quiz for this lesson yet.";
  const out = h("p", {class: "score"});
  const btn = h("button", {onclick: async () => {
    let ok = 0;
    qs.forEach(q => {
      const p = box.querySelector('input[name="q' + q.id + '"]:checked');
      if (p && p.value === q.correct_answer) ok++;
    });
    const score = Math.round(ok / qs.length * 100);
    btn.disabled = true;
    const {error} = await db.from("quiz_attempts").insert({student_id: ME.id, quiz_id: data[0].id, score});
    out.textContent = error ? error.message : `You got ${ok}/${qs.length} (${score}%). Saved!`;
  }}, "Submit answers");
  box.replaceChildren(...qs.map((q, i) => h("div", {class: "q"}, h("p", (i + 1) + ". " + q.text),
    ...q.options.map(o => h("label", {class: "opt"}, h("input", {type: "radio", name: "q" + q.id, value: o}), o)))),
    btn, out);
}

/* ---------- Lab ---------- */
const ICON = {sand:"🏖️", water:"💧", ice:"🧊", wax:"🕯️", fire:"🔥", cold:"❄️", glass:"🪟", steam:"♨️", "melted wax":"🫠"};
const ic = (n) => ICON[n] || "🧪";

async function vLab() {
  const box = h("div", "Loading..."); view("Science lab 🧪", box);
  const {data: ex, error} = await db.from("experiments").select("id,title,description").order("id");
  if (error) return box.textContent = error.message;
  if (!ex.length) return box.textContent = "No experiments for your year yet.";

  let rec = [], items = [], tool = null;
  const desc = h("p"), shelf = h("div", {class: "shelf"}), tools = h("div", {class: "shelf"});
  const beaker = h("div", {class: "beaker"}), res = h("div", {class: "res"});

  const draw = () => {
    beaker.textContent = items.length || tool
      ? items.map(ic).join(" ") + (tool ? "  +  " + ic(tool) : "") : "Your beaker is empty";
    [...tools.children].forEach(b => b.classList.toggle("sel", b.dataset.t === tool));
  };
  const clear = () => { items = []; tool = null; res.textContent = ""; draw(); };

  const load = async (id) => {
    desc.textContent = (ex.find(x => x.id == id) || {}).description || "";
    const {data} = await db.from("recipes").select("*").eq("experiment_id", id);
    rec = data || [];
    const names = [...new Set(rec.flatMap(r => [r.item_a, r.item_b]).filter(Boolean))].sort();
    const tl = [...new Set(rec.map(r => r.tool).filter(Boolean))].sort();
    shelf.replaceChildren(...names.map(n =>
      h("button", {class: "chip", onclick: () => { if (items.length < 2) { items.push(n); draw(); } }}, ic(n) + " " + n)));
    tools.replaceChildren(...tl.map(n => {
      const b = h("button", {class: "chip", onclick: () => { tool = tool === n ? null : n; draw(); }}, ic(n) + " " + n);
      b.dataset.t = n; return b;
    }));
    clear();
  };

  const run = () => {
    const s = [...items].sort();
    const m = rec.find(r => {
      const a = [r.item_a, r.item_b].filter(Boolean).sort();
      return a.length === s.length && a.every((x, i) => x === s[i]) && (r.tool || null) === tool;
    });
    beaker.classList.remove("shake"); void beaker.offsetWidth; beaker.classList.add("shake");
    res.replaceChildren(...(!items.length ? [h("p", "Add an ingredient first.")]
      : m ? [h("div", {class: "big"}, ic(m.result) + " " + m.result), h("p", m.explanation || "")]
      : [h("p", "Nothing happens... try another mix!")]));
  };

  const sel = h("select", {onchange: () => load(sel.value)}, ...ex.map(e => h("option", {value: e.id}, e.title)));
  box.replaceChildren(sel, desc, h("h4", "1. Pick up to 2 ingredients"), shelf,
    h("h4", "2. Pick a tool"), tools, beaker,
    h("div", {class: "center"}, h("button", {onclick: run}, "Run experiment"), h("button", {class: "alt", onclick: clear}, "Clear")),
    res);
  load(ex[0].id);
}

/* ---------- Grades ---------- */
async function vGrades() {
  const box = h("div", "Loading..."); view("My grades", box);
  const {data, error} = await db.from("quiz_attempts")
    .select("score,created_at,quizzes(lessons(title,term_id))")
    .eq("student_id", ME.id).order("created_at", {ascending: false});
  if (error) return box.textContent = error.message;
  if (!data.length) return box.textContent = "No results yet. Take a quiz inside a lesson!";
  box.replaceChildren(...[1, 2, 3].map(t => {
    const r = data.filter(a => a.quizzes && a.quizzes.lessons && a.quizzes.lessons.term_id === t);
    const avg = r.length ? Math.round(r.reduce((s, a) => s + a.score, 0) / r.length) : null;
    return h("div", {class: "card"}, h("h3", "Trimester " + t),
      r.length ? h("table", {}, ...r.map(a => h("tr", {}, h("td", a.quizzes.lessons.title),
        h("td", a.score + "%"), h("td", new Date(a.created_at).toLocaleDateString())))) : h("p", "No results yet."),
      avg === null ? "" : h("p", {class: "score"}, "Average: " + avg + "%"));
  }));
}

/* ---------- Teacher ---------- */
async function vTeacher() {
  if (!PROFILE || !["teacher", "admin"].includes(PROFILE.role)) { location.hash = "#/"; return; }
  const {data: lv} = await db.from("levels").select("*").order("id");
  const inp = (ph, t = "text") => h("input", {placeholder: ph, type: t});
  const say = (p, m, ok) => { p.textContent = m; p.className = ok ? "ok" : "err"; };
  const lmsg = h("p"), qmsg = h("p"), smsg = h("p");

  // add lesson
  const lLevel = h("select", {}, ...opt(lv.map(l => [l.id, l.name])));
  const lTerm = h("select", {}, ...opt([[1, "Trimester 1"], [2, "Trimester 2"], [3, "Trimester 3"]]));
  const lTitle = inp("Lesson title"), lVideo = inp("YouTube link (unlisted video)"), lDesc = inp("Short description");
  const lNotes = h("textarea", {rows: 4, placeholder: "Lesson notes"}), lPos = inp("Order (1, 2, 3...)", "number");
  const qLesson = h("select");
  const fillLessons = async () => {
    const {data} = await db.from("lessons").select("id,title,level_id,term_id").order("level_id").order("term_id").order("position");
    qLesson.replaceChildren(...opt((data || []).map(l =>
      [l.id, ((lv.find(x => x.id === l.level_id) || {}).name || "") + " · T" + l.term_id + " · " + l.title])));
  };
  const addLesson = async () => {
    if (!lTitle.value.trim()) return say(lmsg, "Write a title.");
    const {error} = await db.from("lessons").insert({
      level_id: +lLevel.value, term_id: +lTerm.value, title: lTitle.value.trim(),
      description: lDesc.value.trim() || null, video_url: lVideo.value.trim() || null,
      notes: lNotes.value.trim() || null, position: +lPos.value || 0});
    say(lmsg, error ? error.message : "Lesson added!", !error);
    if (!error) { [lTitle, lVideo, lDesc, lNotes, lPos].forEach(x => x.value = ""); fillLessons(); }
  };

  // add quiz question
  const qText = inp("Question"), qo = [inp("Option A"), inp("Option B"), inp("Option C")];
  const qOk = h("select", {}, ...opt([[0, "A"], [1, "B"], [2, "C"]]));
  const addQ = async () => {
    const o = qo.map(x => x.value.trim()), t = qText.value.trim(), lid = +qLesson.value;
    if (!lid || !t || o.some(x => !x)) return say(qmsg, "Pick a lesson, then fill the question and 3 options.");
    const {data: f} = await db.from("quizzes").select("id").eq("lesson_id", lid).limit(1);
    let qid = f && f[0] && f[0].id;
    if (!qid) {
      const {data: c, error} = await db.from("quizzes").insert({lesson_id: lid, title: "Quiz"}).select("id").single();
      if (error) return say(qmsg, error.message);
      qid = c.id;
    }
    const {error} = await db.from("questions").insert({quiz_id: qid, text: t, options: o, correct_answer: o[+qOk.value]});
    say(qmsg, error ? error.message : "Question added!", !error);
    if (!error) [qText, ...qo].forEach(x => x.value = "");
  };

  // students
  const table = h("div");
  const loadSt = async () => {
    const {data, error} = await db.from("profiles").select("id,full_name,role,level_id,xp").order("full_name");
    if (error) return table.textContent = error.message;
    table.replaceChildren(h("table", {}, ...data.map(p => {
      const s = h("select", {onchange: async () => {
        const {error} = await db.from("profiles").update({level_id: s.value === "" ? null : +s.value}).eq("id", p.id);
        say(smsg, error ? error.message : "Saved for " + (p.full_name || "student"), !error);
      }}, ...opt([["", "— no year —"], ...lv.map(l => [l.id, l.name])]));
      s.value = p.level_id == null ? "" : String(p.level_id);
      return h("tr", {}, h("td", p.full_name || "(no name)"), h("td", p.role), h("td", {}, s), h("td", p.xp + " XP"));
    })));
  };

  view("Teacher space",
    h("div", {class: "card"}, h("h3", "Add a lesson"), lLevel, lTerm, lTitle, lVideo, lDesc, lNotes, lPos,
      h("button", {onclick: addLesson}, "Add lesson"), lmsg),
    h("div", {class: "card"}, h("h3", "Add a quiz question"), qLesson, qText, ...qo,
      h("label", {}, "Correct answer: "), qOk, h("button", {onclick: addQ}, "Add question"), qmsg),
    h("div", {class: "card"}, h("h3", "Students"),
      h("p", "Choose each student's year. Without a year, they see no lessons."), table, smsg));
  fillLessons(); loadSt();
}

/* ---------- Router ---------- */
async function route() {
  const parts = location.hash.replace(/^#\/?/, "").split("/");
  const name = parts[0];
  if (!name) { document.body.classList.remove("inapp"); return; }

  const {data} = await db.auth.getSession();
  if (!data.session) { location.hash = ""; return; }
  ME = data.session.user;
  PROFILE = await getProfile(ME.id);
  document.body.classList.add("inapp");
  setLit(true);

  const views = {
    lessons: vLessons, lesson: () => vLesson(+parts[1]),
    lab: vLab, grades: vGrades, teacher: vTeacher
  };
  (views[name] || (() => { location.hash = "#/"; }))();
}
addEventListener("hashchange", route);