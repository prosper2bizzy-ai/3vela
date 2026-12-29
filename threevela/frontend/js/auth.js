/* Supabase-native email confirmation, password sign-in, and Google PKCE OAuth. */
(function () {
  const R = window.Resell;
  if (!R) return;
  const $ = (id) => document.getElementById(id);
  const showError = (err) => {
    const node = $("form-error");
    if (node) node.textContent = err?.message || (typeof err === "string" ? err : "Something went wrong.");
  };
  const clearError = () => { const node = $("form-error"); if (node) node.textContent = ""; };

  async function config() {
    try {
      return await R.api("/api/auth/config");
    } catch {
      return { supabaseUrl: R.supabaseUrl, supabasePublishableKey: "" };
    }
  }

  function base64url(bytes) {
    return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  async function googleSignIn() {
    const c = await config();
    const supabaseUrl = c.supabaseUrl || R.supabaseUrl;
    const publishableKey = c.supabasePublishableKey || "";
    if (!supabaseUrl || !publishableKey) throw new Error("Google sign-in is not configured yet.");
    const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const challenge = base64url(digest);
    sessionStorage.setItem("3vela-pkce", verifier);
    const redirect = `${location.origin}/auth/callback.html`;
    const url = new URL(`${supabaseUrl}/auth/v1/authorize`);
    url.searchParams.set("provider", "google");
    url.searchParams.set("apikey", publishableKey);
    url.searchParams.set("redirect_to", redirect);
    url.searchParams.set("code_challenge", challenge);
    url.searchParams.set("code_challenge_method", "s256");
    location.href = url.toString();
  }

  function paintPassword() {
    const input = $("password");
    const meter = $("meter");
    const label = $("strength-label");
    if (!input || !meter) return false;
    const value = input.value;
    const checks = R.passwordChecks(value);
    const level = R.passwordLevel(value);
    Object.keys(checks).forEach((key) => {
      document.querySelector(`[data-rule="${key}"]`)?.classList.toggle("done", checks[key]);
    });
    meter.style.width = `${(level.passed / 4) * 100}%`;
    meter.className = level.level === "empty" ? "" : level.level;
    input.classList.remove("pw-weak", "pw-good", "pw-strong");
    if (level.level !== "empty") input.classList.add(`pw-${level.level}`);
    if (label) {
      label.textContent = level.label;
      label.className = `strength-label ${level.level === "empty" ? "" : level.level}`;
    }
    return level.level === "strong";
  }

  function wireToggle(button, fields) {
    if (!button) return;
    button.addEventListener("click", () => {
      const show = fields[0].type === "password";
      fields.forEach((field) => { field.type = show ? "text" : "password"; });
      button.textContent = show ? "Hide" : "Show";
    });
  }

  function wireSignup() {
    const form = $("auth-form");
    const password = $("password");
    const confirm = $("confirm");
    const submit = $("submit");
    const refresh = () => {
      const strong = paintPassword();
      const match = confirm.value.length > 0 && confirm.value === password.value;
      const confirmError = $("confirm-error");
      if (confirmError) confirmError.classList.toggle("hidden", !(confirm.value.length > 0 && !match));
      const agreed = $("terms")?.checked;
      if (submit) submit.disabled = !(strong && match && agreed && $("name").value.trim().length >= 2 && $("email").value.includes("@"));
    };
    ["input", "change"].forEach((eventName) => {
      [password, confirm, $("name"), $("email"), $("terms")].forEach((el) => el?.addEventListener(eventName, refresh));
    });
    wireToggle($("toggle"), [password, confirm]);
    $("google-signin")?.addEventListener("click", () => googleSignIn().catch(showError));
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearError();
      if (!$("terms").checked) {
        showError(new Error("Please accept the Terms of Service and Privacy Policy before creating an account."));
        return;
      }
      if (!R.passwordStrong(password.value)) {
        showError(new Error("Use a strong password: 10+ characters with letters, numbers, and a symbol."));
        return;
      }
      if (password.value !== confirm.value) {
        $("confirm-error")?.classList.remove("hidden");
        return;
      }
      submit.disabled = true;
      submit.textContent = "Creating account…";
      try {
        const result = await R.api("/api/auth/signup", {
          method: "POST",
          body: JSON.stringify({
            name: $("name").value,
            email: $("email").value,
            password: password.value,
            terms: true,
          }),
        });
        $("form-success").textContent = result.message;
        form.reset();
        paintPassword();
      } catch (err) {
        showError(err);
      } finally {
        submit.textContent = "Create account";
        refresh();
      }
    });
    refresh();
  }

  function wireLogin() {
    const form = $("auth-form");
    wireToggle($("toggle"), [$("password")]);
    $("google-signin")?.addEventListener("click", () => googleSignIn().catch(showError));
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearError();
      const submit = $("submit");
      submit.disabled = true;
      submit.textContent = "Signing in…";
      try {
        await R.api("/api/auth/login-native", {
          method: "POST",
          body: JSON.stringify({
            email: $("email").value,
            password: $("password").value,
            remember: Boolean($("remember")?.checked),
          }),
        });
        location.href = "/dashboard.html";
      } catch (err) {
        showError(err);
        submit.disabled = false;
        submit.textContent = "Sign in";
      }
    });
  }

  function wireForgot() {
    $("auth-form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearError();
      const submit = $("submit");
      submit.disabled = true;
      try {
        const result = await R.api("/api/auth/forgot", {
          method: "POST",
          body: JSON.stringify({ email: $("email").value }),
        });
        $("form-success").textContent = result.message || "If an account exists for that email, we sent a code.";
      } catch (err) {
        showError(err);
      } finally {
        submit.disabled = false;
      }
    });
  }

  async function boot() {
    const page = document.body.dataset.page;
    if (page !== "admin") await R.boot();
    if (page === "signup") wireSignup();
    if (page === "login") wireLogin();
    if (page === "forgot") wireForgot();
    if (page === "admin") await adminBoot();
  }

  async function adminBoot() {
    try {
      await R.boot();
      if (!R.user) { location.href = "/login.html"; return; }
      const status = await R.api("/api/auth/admin/status");
      const root = $("admin-gate");
      const verified = `<h2>Admin access verified</h2><p>Your admin session expires after six minutes of inactivity.</p><a href="/">Return to marketplace</a>`;
      try { await R.api("/api/admin/posts"); root.innerHTML = verified; return; } catch { /* still gated */ }
      root.innerHTML = `<h2>${status.passcodeSet ? "Admin security check" : "Create your admin passcode"}</h2><p>${status.passcodeSet ? "Enter your five-digit passcode." : "Choose a five-digit passcode for future admin logins."}</p><form id="admin-pass-form"><label>5-digit passcode<input id="admin-passcode" inputmode="numeric" maxlength="5" pattern="[0-9]{5}" required></label><button>${status.passcodeSet ? "Continue" : "Save passcode"}</button></form><p id="admin-error" role="alert"></p>`;
      $("admin-pass-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const passcode = $("admin-passcode").value;
        try {
          if (!status.passcodeSet) await R.api("/api/auth/admin/passcode", { method: "POST", body: JSON.stringify({ passcode }) });
          await R.api("/api/auth/admin/challenge", { method: "POST", body: JSON.stringify({ passcode }) });
          root.innerHTML = `<h2>Email verification</h2><p>Enter the six-digit code sent to ${R.user.email}. It expires in 60 seconds.</p><form id="admin-otp-form"><label>6-digit code<input id="admin-otp" inputmode="numeric" maxlength="6" required></label><button>Verify and enter admin</button></form><p id="admin-error" role="alert"></p>`;
          $("admin-otp-form").addEventListener("submit", async (ev) => {
            ev.preventDefault();
            try {
              await R.api("/api/auth/admin/verify", { method: "POST", body: JSON.stringify({ code: $("admin-otp").value }) });
              location.reload();
            } catch (err) { $("admin-error").textContent = err.message; }
          });
        } catch (err) { $("admin-error").textContent = err.message; }
      });
    } catch (err) { showError(err); }
  }

  document.addEventListener("DOMContentLoaded", () => boot().catch(showError));
})();
