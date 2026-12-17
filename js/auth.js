async function signUp(fullName, email, password) {
  const { error } = await db.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });
  return error;
}

async function login(email, password) {
  const { error } = await db.auth.signInWithPassword({ email, password });
  return error;
}

async function logout() {
  await db.auth.signOut();
  window.location.href = "index.html";
}

// Call this at the top of every protected page
async function requireLogin() {
  const { data } = await db.auth.getSession();
  if (!data.session) {
    window.location.href = "index.html";
    return null;
  }
  return data.session.user;
}

async function getProfile(userId) {
  const { data, error } = await db
    .from("profiles")
    .select("full_name, role, xp, level_id, levels(name)")
    .eq("id", userId)
    .single();
  return error ? null : data;
}