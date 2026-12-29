(function () {
  "use strict";

  const API_BASE_URL = ""; // same server as the pages
  const SESSION_KEY = "studentInsight_user";

  function readUser() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  }

  function saveUser(user, remember) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    if (remember) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }

  async function signup({ name, email, password }) {
    const response = await fetch(`${API_BASE_URL}/api/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || "Could not create account.");
    return data.user;
  }

  async function login({ email, password, remember }) {
    const response = await fetch(`${API_BASE_URL}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password, remember }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || "Could not log in.");
    saveUser(data.user, Boolean(remember));
    return data.user;
  }

  async function logout() {
    try {
      await fetch(`${API_BASE_URL}/api/logout`, { method: "POST" });
    } catch {
      // Still clear the browser's copy if the server cannot be reached.
    }
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  function addNavUserControl() {
    const nav = document.querySelector("#mainNav");
    if (!nav) return;
    const user = readUser();
    if (!user) return;

    const wrapper = document.createElement("div");
    wrapper.className = "ms-lg-2 d-flex align-items-center gap-2";
    wrapper.innerHTML = `
      <span class="small text-white-50 d-none d-lg-inline">${String(user.name).replace(/[<>]/g, "")}</span>
      <button type="button" class="btn btn-sm btn-outline-light" id="logoutBtn">
        <i class="bi bi-box-arrow-right"></i> Logout
      </button>
    `;
    nav.appendChild(wrapper);
    document.getElementById("logoutBtn").addEventListener("click", async () => {
      await logout();
      location.href = "login.html";
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const protectedPages = ["prediction.html", "dashboard.html"];
    const page = location.pathname.split("/").pop();
    if (protectedPages.includes(page) && !readUser()) {
      location.replace(`login.html?next=${encodeURIComponent(page)}`);
      return;
    }
    addNavUserControl();
  });

  window.SIAuth = { signup, login, logout, isLoggedIn: () => Boolean(readUser()) };
})();
