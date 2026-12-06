// ForLink — create account page
// Set REGISTER_URL to your backend endpoint (e.g. "/api/register").
// While it is null, the page runs in demo mode and no account is actually created.
// Always re-check every field on the server: validation here is only for convenience.
const REGISTER_URL = null;
const REDIRECT_AFTER_REGISTER = "login.html";

const form = document.getElementById("registerForm");
const nameInput = document.getElementById("fullName");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const confirmInput = document.getElementById("confirmPassword");
const termsInput = document.getElementById("terms");
const toggleBtn = document.getElementById("togglePassword");
const submitBtn = document.getElementById("submitBtn");
const formAlert = document.getElementById("formAlert");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// One button shows or hides both password fields
toggleBtn.addEventListener("click", () => {
  const show = passwordInput.type === "password";
  [passwordInput, confirmInput].forEach((i) => (i.type = show ? "text" : "password"));
  toggleBtn.textContent = show ? "Hide" : "Show";
  toggleBtn.setAttribute("aria-label", show ? "Hide passwords" : "Show passwords");
  toggleBtn.setAttribute("aria-pressed", String(show));
});

function setError(input, message) {
  input.closest(".field").classList.toggle("invalid", Boolean(message));
  document.getElementById(input.id + "Error").textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
  return !message;
}

const validators = {
  fullName: () => setError(nameInput, nameInput.value.trim() ? "" : "Enter your full name."),
  email: () => {
    const v = emailInput.value.trim();
    if (!v) return setError(emailInput, "Enter your email address.");
    return setError(emailInput, EMAIL_PATTERN.test(v) ? "" : "Enter a valid email, like you@example.com.");
  },
  password: () => {
    const v = passwordInput.value;
    if (!v) return setError(passwordInput, "Create a password.");
    return setError(passwordInput, v.length >= 8 ? "" : "Password must be at least 8 characters.");
  },
  confirmPassword: () => {
    const v = confirmInput.value;
    if (!v) return setError(confirmInput, "Enter your password again.");
    return setError(confirmInput, v === passwordInput.value ? "" : "Passwords don't match.");
  },
  terms: () => setError(termsInput, termsInput.checked ? "" : "Agree to the terms and privacy policy to continue.")
};

const inputs = { fullName: nameInput, email: emailInput, password: passwordInput, confirmPassword: confirmInput, terms: termsInput };

// Validate on blur, then keep re-checking while the person fixes a field
Object.entries(inputs).forEach(([key, input]) => {
  const isCheckbox = input.type === "checkbox";
  input.addEventListener(isCheckbox ? "change" : "blur", () => {
    if (isCheckbox || input.value) validators[key]();
  });
  if (!isCheckbox) {
    input.addEventListener("input", () => {
      showAlert("");
      if (input.closest(".invalid")) validators[key]();
      if (key === "password" && confirmInput.value) validators.confirmPassword();
    });
  }
});

function showAlert(message) {
  formAlert.textContent = message;
  formAlert.hidden = !message;
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  submitBtn.classList.toggle("loading", isLoading);
  submitBtn.querySelector(".submit-text").textContent = isLoading ? "Creating account" : "Create account";
}

async function register(payload) {
  if (!REGISTER_URL) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    return { ok: true };
  }
  const response = await fetch(REGISTER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload)
  });
  if (response.status === 409) return { ok: false, message: "An account with this email already exists. Try logging in instead." };
  if (!response.ok) return { ok: false, message: "Something went wrong on our side. Try again in a moment." };
  return { ok: true };
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showAlert("");

  // Run every check so all errors show at once, then focus the first bad field
  const results = Object.keys(inputs).map((key) => [key, validators[key]()]);
  const firstBad = results.find(([, ok]) => !ok);
  if (firstBad) return inputs[firstBad[0]].focus();

  setLoading(true);
  try {
    const result = await register({
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      password: passwordInput.value
    });
    if (result.ok) {
      window.location.href = REDIRECT_AFTER_REGISTER;
      return;
    }
    showAlert(result.message);
  } catch (err) {
    showAlert("Can't reach ForLink. Check your connection and try again.");
  } finally {
    setLoading(false);
  }
});
