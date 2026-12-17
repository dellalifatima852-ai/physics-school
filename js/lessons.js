// ---------- Lessons list (lessons.html) ----------
async function loadLessonList() {
  const user = await requireLogin();
  if (!user) return;

  const box = document.getElementById("list");

  const { data: lessons, error } = await db
    .from("lessons")
    .select("id, title, term_id, position")
    .order("term_id")
    .order("position");

  if (error) { box.textContent = "Error: " + error.message; return; }
  if (!lessons.length) { box.textContent = "No lessons yet for your level."; return; }

  const { data: prog } = await db
    .from("lesson_progress")
    .select("lesson_id, completed")
    .eq("student_id", user.id);
  const done = new Set((prog || []).filter(p => p.completed).map(p => p.lesson_id));

  box.innerHTML = "";
  for (let t = 1; t <= 3; t++) {
    const card = document.createElement("div");
    card.className = "card";

    const h = document.createElement("h2");
    h.textContent = "Trimester " + t;
    card.appendChild(h);

    const termLessons = lessons.filter(l => l.term_id === t);
    if (!termLessons.length) {
      const p = document.createElement("p");
      p.textContent = "No lessons yet.";
      card.appendChild(p);
    }

    termLessons.forEach(l => {
      const a = document.createElement("a");
      a.className = "lesson-link";
      a.href = "lesson.html?id=" + l.id;
      a.textContent = (done.has(l.id) ? "✅ " : "▶ ") + l.title;
      card.appendChild(a);
    });

    box.appendChild(card);
  }
}

// ---------- One lesson (lesson.html) ----------
let currentLessonId = null;
let currentUser = null;

function getYouTubeEmbed(url) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? "https://www.youtube-nocookie.com/embed/" + m[1] : null;
}

async function loadLesson() {
  currentUser = await requireLogin();
  if (!currentUser) return;

  currentLessonId = Number(new URLSearchParams(location.search).get("id"));

  const { data: lesson, error } = await db
    .from("lessons")
    .select("*")
    .eq("id", currentLessonId)
    .single();

  if (error || !lesson) {
    document.getElementById("title").textContent = "Lesson not found";
    return;
  }

  document.getElementById("title").textContent = lesson.title;
  document.getElementById("notes").textContent = lesson.notes || lesson.description || "No notes.";

  const videoBox = document.getElementById("video");
  const embed = getYouTubeEmbed(lesson.video_url);
  if (embed) {
    const f = document.createElement("iframe");
    f.src = embed;
    f.className = "video-frame";
    f.allowFullscreen = true;
    videoBox.appendChild(f);
  } else {
    videoBox.textContent = "No video for this lesson.";
  }

  loadQuiz(currentLessonId, currentUser);
}

async function markDone() {
  const btn = document.getElementById("doneBtn");
  const { error } = await db.from("lesson_progress").upsert({
    student_id: currentUser.id,
    lesson_id: currentLessonId,
    completed: true
  });
  btn.textContent = error ? "Error: " + error.message : "✅ Completed";
}