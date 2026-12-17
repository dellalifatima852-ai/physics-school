async function loadQuiz(lessonId, user) {
  const box = document.getElementById("quiz");

  const { data, error } = await db
    .from("quizzes")
    .select("id, title, questions(id, text, options, correct_answer)")
    .eq("lesson_id", lessonId)
    .limit(1);

  if (error) { box.textContent = "Error: " + error.message; return; }
  if (!data.length || !data[0].questions.length) {
    box.textContent = "No quiz for this lesson yet.";
    return;
  }

  const quiz = data[0];
  const questions = quiz.questions.sort((a, b) => a.id - b.id);
  box.innerHTML = "";

  questions.forEach((q, i) => {
    const div = document.createElement("div");
    div.className = "question";

    const p = document.createElement("p");
    p.textContent = (i + 1) + ". " + q.text;
    div.appendChild(p);

    q.options.forEach(opt => {
      const label = document.createElement("label");
      label.className = "option";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "q" + q.id;
      radio.value = opt;

      label.appendChild(radio);
      label.appendChild(document.createTextNode(opt));
      div.appendChild(label);
    });

    box.appendChild(div);
  });

  const btn = document.createElement("button");
  btn.textContent = "Submit answers";

  const result = document.createElement("p");
  result.className = "avg";

  btn.onclick = async () => {
    let correct = 0;
    questions.forEach(q => {
      const picked = document.querySelector('input[name="q' + q.id + '"]:checked');
      if (picked && picked.value === q.correct_answer) correct++;
    });

    const score = Math.round((correct / questions.length) * 100);
    btn.disabled = true;

    const { error } = await db.from("quiz_attempts").insert({
      student_id: user.id,
      quiz_id: quiz.id,
      score: score
    });

    if (error) {
      result.className = "error";
      result.textContent = "Could not save: " + error.message;
    } else {
      result.className = "ok avg";
      result.textContent = "You got " + correct + " / " + questions.length + " (" + score + "%). Saved!";
    }
  };

  box.appendChild(btn);
  box.appendChild(result);
}