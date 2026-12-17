const $ = (id) => document.getElementById(id);

const ICONS = {
  sand: "🏖️", water: "💧", ice: "🧊", wax: "🕯️",
  fire: "🔥", cold: "❄️",
  glass: "🪟", steam: "♨️", "melted wax": "🫠"
};
const icon = (name) => ICONS[name] || "🧪";

let recipes = [];
let chosen = [];
let tool = null;

async function initLab() {
  const user = await requireLogin();
  if (!user) return;

  const { data: exps, error } = await db
    .from("experiments")
    .select("id, title, description")
    .order("id");

  if (error) { $("expDesc").textContent = "Error: " + error.message; return; }
  if (!exps.length) {
    $("expSelect").style.display = "none";
    $("expDesc").textContent = "No experiments for your level yet.";
    return;
  }

  const select = $("expSelect");
  exps.forEach(e => {
    const o = document.createElement("option");
    o.value = e.id;
    o.textContent = e.title;
    select.appendChild(o);
  });
  select.onchange = () => showExperiment(exps, Number(select.value));
  showExperiment(exps, exps[0].id);
}

async function showExperiment(exps, id) {
  const exp = exps.find(e => e.id === id);
  $("expDesc").textContent = exp.description || "";

  const { data, error } = await db.from("recipes").select("*").eq("experiment_id", id);
  recipes = error ? [] : data;

  renderShelves();
  clearLab();
}

function renderShelves() {
  const items = [...new Set(recipes.flatMap(r => [r.item_a, r.item_b]).filter(Boolean))].sort();
  const tools = [...new Set(recipes.map(r => r.tool).filter(Boolean))].sort();

  $("items").innerHTML = "";
  items.forEach(name => {
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = icon(name) + " " + name;
    b.onclick = () => addItem(name);
    $("items").appendChild(b);
  });

  $("tools").innerHTML = "";
  tools.forEach(name => {
    const b = document.createElement("button");
    b.className = "chip";
    b.dataset.tool = name;
    b.textContent = icon(name) + " " + name;
    b.onclick = () => selectTool(name);
    $("tools").appendChild(b);
  });
}

function addItem(name) {
  if (chosen.length >= 2) {
    $("result").textContent = "The beaker is full. Press Clear to start again.";
    return;
  }
  chosen.push(name);
  renderBeaker();
}

function selectTool(name) {
  tool = (tool === name) ? null : name;
  document.querySelectorAll("#tools .chip").forEach(c => {
    c.classList.toggle("selected", c.dataset.tool === tool);
  });
  renderBeaker();
}

function renderBeaker() {
  if (!chosen.length && !tool) {
    $("beaker").textContent = "Your beaker is empty";
    return;
  }
  $("beaker").textContent = chosen.map(icon).join(" ") + (tool ? "  +  " + icon(tool) : "");
}

function runExperiment() {
  const box = $("result");
  box.innerHTML = "";

  if (!chosen.length) {
    box.textContent = "Add at least one ingredient to the beaker.";
    return;
  }

  const sorted = [...chosen].sort();
  const match = recipes.find(r => {
    const items = [r.item_a, r.item_b].filter(Boolean).sort();
    return items.length === sorted.length
      && items.every((x, i) => x === sorted[i])
      && (r.tool || null) === tool;
  });

  const beaker = $("beaker");
  beaker.classList.remove("shake");
  void beaker.offsetWidth;
  beaker.classList.add("shake");

  if (match) {
    const big = document.createElement("div");
    big.className = "big";
    big.textContent = icon(match.result) + " " + match.result;

    const p = document.createElement("p");
    p.textContent = match.explanation || "";

    box.append(big, p);
  } else {
    box.textContent = "Nothing interesting happens... try another combination!";
  }
}

function clearLab() {
  chosen = [];
  tool = null;
  document.querySelectorAll("#tools .chip").forEach(c => c.classList.remove("selected"));
  $("result").innerHTML = "";
  renderBeaker();
}