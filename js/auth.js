const USER_KEY = "ys_current_user";

export function getCurrentUser() {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function loginUser(name, email) {
  const user = { name: name.trim(), email: email.trim().toLowerCase() };
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  return user;
}

export function logoutUser() {
  localStorage.removeItem(USER_KEY);
}