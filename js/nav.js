async function renderNav() {
  const box = document.getElementById("nav");
  if (!box) return;

  const { data } = await db.auth.getSession();
  if (!data.session) return;

  const profile = await getProfile(data.session.user.id);
  const isTeacher = profile && (profile.role === "teacher" || profile.role === "admin");

  const links = [
    ["dashboard.html", "Home"],
    ["lessons.html", "Lessons"],
    ["experiment.html", "Lab"],
    ["grades.html", "Grades"]
  ];
  if (isTeacher) links.push(["teacher.html", "Teacher"]);

  box.className = "nav";
  box.innerHTML = "";

  links.forEach(([href, label]) => {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = label;
    if (location.pathname.endsWith(href)) a.className = "active";
    box.appendChild(a);
  });

  const out = document.createElement("a");
  out.href = "#";
  out.textContent = "Log out";
  out.onclick = (e) => { e.preventDefault(); logout(); };
  box.appendChild(out);
}