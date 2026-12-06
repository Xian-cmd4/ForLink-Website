// ForLink login page
// Set LOGIN_URL to your backend endpoint (e.g. "/api/login").
// While it is null, the page runs in demo mode: any valid email + password
// (8+ characters) logs in, so you can test the flow without a server.
const LOGIN_URL = null;
const REDIRECT_AFTER_LOGIN = "/system-dashboard";

const form = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const rememberInput = document.getElementById("remember");
const toggleBtn = document.getElementById("togglePassword");
const submitBtn = document.getElementById("submitBtn");
const formAlert = document.getElementById("formAlert");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Show / hide password
toggleBtn.addEventListener("click", () => {
  const show = passwordInput.type === "password";
  passwordInput.type = show ? "text" : "password";
  toggleBtn.textContent = show ? "Hide" : "Show";
  toggleBtn.setAttribute("aria-label", show ? "Hide password" : "Show password");
  toggleBtn.setAttribute("aria-pressed", String(show));
});

// Field helpers
function setError(input, message) {
  const field = input.closest(".field");
  field.classList.toggle("invalid", Boolean(message));
  document.getElementById(input.id + "Error").textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
}

function validateEmail() {
  const value = emailInput.value.trim();
  if (!value) return setError(emailInput, "Enter your email address."), false;
  if (!EMAIL_PATTERN.test(value)) return setError(emailInput, "Enter a valid email, like you@example.com."), false;
  setError(emailInput, "");
  return true;
}

function validatePassword() {
  const value = passwordInput.value;
  if (!value) return setError(passwordInput, "Enter your password."), false;
  if (value.length < 8) return setError(passwordInput, "Password must be at least 8 characters."), false;
  setError(passwordInput, "");
  return true;
}

function showAlert(message) {
  formAlert.textContent = message;
  formAlert.hidden = !message;
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  submitBtn.classList.toggle("loading", isLoading);
  submitBtn.querySelector(".submit-text").textContent = isLoading ? "Logging in" : "Log in";
}

// Replace the demo branch with your real API if needed
async function authenticate(email, password, remember) {
  if (!LOGIN_URL) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    return { ok: true };
  }
  const response = await fetch(LOGIN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password, remember })
  });
  if (response.status === 401) return { ok: false, message: "Email or password is incorrect." };
  if (!response.ok) return { ok: false, message: "Something went wrong on our side. Try again in a moment." };
  return { ok: true };
}

// Validate when leaving a field, and clear errors as the person fixes them
emailInput.addEventListener("blur", () => emailInput.value && validateEmail());
passwordInput.addEventListener("blur", () => passwordInput.value && validatePassword());
emailInput.addEventListener("input", () => { showAlert(""); if (emailInput.closest(".invalid")) validateEmail(); });
passwordInput.addEventListener("input", () => { showAlert(""); if (passwordInput.closest(".invalid")) validatePassword(); });

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showAlert("");

  const emailOk = validateEmail();
  const passwordOk = validatePassword();
  if (!emailOk) return emailInput.focus();
  if (!passwordOk) return passwordInput.focus();

  setLoading(true);
  try {
    const result = await authenticate(emailInput.value.trim(), passwordInput.value, rememberInput.checked);
    if (result.ok) {
      window.location.href = REDIRECT_AFTER_LOGIN;
      return;
    }
    showAlert(result.message);
    passwordInput.focus();
  } catch (err) {
    showAlert("Can't reach ForLink. Check your connection and try again.");
  } finally {
    setLoading(false);
  }
});
