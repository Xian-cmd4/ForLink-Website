// ForLink — forgot password page
// Set RESET_URL to your backend endpoint (e.g. "/api/forgot-password").
// While it is null, the page runs in demo mode and no email is sent.
// Your server should show the same success result whether or not the email has
// an account, so this page can't be used to find out who is registered.
const RESET_URL = null;

const form = document.getElementById("forgotForm");
const emailInput = document.getElementById("email");
const submitBtn = document.getElementById("submitBtn");
const formAlert = document.getElementById("formAlert");
const successBox = document.getElementById("successBox");
const successText = document.getElementById("successText");
const tryAgain = document.getElementById("tryAgain");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function setError(message) {
  emailInput.closest(".field").classList.toggle("invalid", Boolean(message));
  document.getElementById("emailError").textContent = message;
  emailInput.setAttribute("aria-invalid", message ? "true" : "false");
  return !message;
}

function validateEmail() {
  const v = emailInput.value.trim();
  if (!v) return setError("Enter your email address.");
  return setError(EMAIL_PATTERN.test(v) ? "" : "Enter a valid email, like you@example.com.");
}

function showAlert(message) {
  formAlert.textContent = message;
  formAlert.hidden = !message;
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  submitBtn.classList.toggle("loading", isLoading);
  submitBtn.querySelector(".submit-text").textContent = isLoading ? "Sending" : "Send reset link";
}

async function requestReset(email) {
  if (!RESET_URL) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    return { ok: true };
  }
  const response = await fetch(RESET_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email })
  });
  if (!response.ok) return { ok: false, message: "Something went wrong on our side. Try again in a moment." };
  return { ok: true };
}

emailInput.addEventListener("blur", () => emailInput.value && validateEmail());
emailInput.addEventListener("input", () => { showAlert(""); if (emailInput.closest(".invalid")) validateEmail(); });

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showAlert("");
  if (!validateEmail()) return emailInput.focus();

  const email = emailInput.value.trim();
  setLoading(true);
  try {
    const result = await requestReset(email);
    if (result.ok) {
      successText.textContent = "If an account exists for " + email + ", we've sent a link to reset your password. It may take a few minutes to arrive.";
      form.hidden = true;
      successBox.hidden = false;
      successBox.querySelector("h1").setAttribute("tabindex", "-1");
      successBox.querySelector("h1").focus();
      return;
    }
    showAlert(result.message);
  } catch (err) {
    showAlert("Can't reach ForLink. Check your connection and try again.");
  } finally {
    setLoading(false);
  }
});

tryAgain.addEventListener("click", () => {
  successBox.hidden = true;
  form.hidden = false;
  emailInput.value = "";
  setError("");
  emailInput.focus();
});
