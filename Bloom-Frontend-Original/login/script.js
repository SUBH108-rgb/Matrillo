const form = document.querySelector("#authForm");
    const nameField = document.querySelector("#nameField");
    const nameInput = document.querySelector("#name");
    const phoneField = document.querySelector("#phoneField");
    const phoneInput = document.querySelector("#phone");
    const roleField = document.querySelector("#roleField");
    const roleInput = document.querySelector("#accountRole");
    const emailInput = document.querySelector("#email");
    const passwordInput = document.querySelector("#password");
    const title = document.querySelector("#pageTitle");
    const intro = document.querySelector("#pageIntro");
    const submitButton = document.querySelector("#submitButton");
    const switchButton = document.querySelector("#switchMode");
    const message = document.querySelector("#message");
    const forgotLink = document.querySelector("#forgotLink");
    const forgotPanel = document.querySelector("#forgotPanel");
    const resetMessage = document.querySelector("#resetMessage");
    const resetOtpFields = document.querySelector("#resetOtpFields");
    let signupOtpSent = false;

    let mode = "login";

    function showMode(newMode) {
      mode = newMode;
      const registering = mode === "register";

      nameField.hidden = !registering;
      nameInput.required = registering;
      phoneField.hidden = !registering;
      phoneInput.required = registering;
      roleField.hidden = !registering;
      roleInput.required = registering;
      passwordInput.autocomplete = registering ? "new-password" : "current-password";

      title.textContent = registering ? "Create your account" : "Sign in";
      document.querySelector('label[for="email"]').textContent = registering ? "Email" : "Email or mobile number";
      emailInput.placeholder = registering ? "name@example.com" : "name@example.com or +91 mobile";
      intro.textContent = registering
        ? "Create a separate account for your role."
        : "Sign in to open your pregnancy-care dashboard.";
      submitButton.textContent = registering ? "Create account" : "Sign in";
      switchButton.textContent = registering
        ? "Already have an account? Sign in"
        : "Create an account";
      message.textContent = "";
      forgotLink.hidden = registering;
      document.querySelector("#signupOtpField").hidden = true;
      document.querySelector("#signupOtp").required = false;
      signupOtpSent = false;
    }

    const nextPageAtStart = new URLSearchParams(window.location.search).get("next");
    if (nextPageAtStart === "../family/index.html") roleInput.value = "family";
    if (nextPageAtStart === "../doctor/index.html") roleInput.value = "doctor";

    switchButton.addEventListener("click", function () {
      showMode(mode === "login" ? "register" : "login");
    });


    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      message.textContent = "";

      const details = mode === "register"
        ? {
            name: nameInput.value.trim(),
            email: emailInput.value.trim(),
            phone: phoneInput.value.trim(),
            password: passwordInput.value,
            role: roleInput.value
          }
        : { identifier: emailInput.value.trim(), password: passwordInput.value };

      if (mode === "register" && signupOtpSent) {
        details.phone = phoneInput.value.trim();
        details.code = document.querySelector("#signupOtp").value.trim();
      }

      const route = mode === "login"
        ? "/api/auth/login"
        : signupOtpSent
          ? "/api/auth/register/verify-code"
          : "/api/auth/register/send-code";

      try {
        const response = await fetch(route, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(details)
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Sign in nahi ho saka.");
        }

        if (mode === "register" && !signupOtpSent) {
          signupOtpSent = true;
          document.querySelector("#signupOtpField").hidden = false;
          document.querySelector("#signupOtp").required = true;
          submitButton.textContent = "Verify OTP and create account";
          message.style.color = "#315c4d";
          message.textContent = result.testCode
            ? "Local test OTP " + result.testCode + " hai. Code dalo, phir account banega; SMS nahi bheja."
            : "SMS OTP bhej diya. Code dalo, phir account banega.";
          return;
        }

        const nextPage = new URLSearchParams(window.location.search).get("next");
        const expectedRole = nextPage === "../family/index.html"
          ? "family"
          : nextPage === "../doctor/index.html"
            ? "doctor"
            : nextPage === "../Dashboard/index.html"
              ? "patient"
              : result.role || "patient";
        if (result.role && result.role !== expectedRole) {
          throw new Error("Yeh " + result.role + " account hai. Is view ke liye alag account chuno.");
        }
        const allowedPages = [
          "../Dashboard/index.html",
          "../family/index.html",
          "../doctor/index.html"
        ];
        const pageForRole = {
          patient: "../Dashboard/index.html",
          family: "../family/index.html",
          doctor: "../doctor/index.html"
        };
        window.location.href = allowedPages.includes(nextPage)
          ? nextPage
          : pageForRole[result.role] || "../Dashboard/index.html";
      } catch (error) {
        message.style.color = "#9a3b3b";
        message.textContent =
          error.message || "Sign in nahi ho paya. Dobara try karein.";
      }
    });

    document.querySelector("#resendSignupOtp").addEventListener("click", async function () {
      const details = {
        name: nameInput.value.trim(), email: emailInput.value.trim(),
        phone: phoneInput.value.trim(), password: passwordInput.value,
        role: roleInput.value
      };
      try {
        const response = await fetch("/api/auth/register/send-code", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(details)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "OTP dobara nahi bheja.");
        message.textContent = result.testCode
          ? "Local test OTP " + result.testCode + " hai; SMS nahi bheja."
          : "Naya OTP mobile par bhej diya.";
      } catch (error) { message.textContent = error.message; }
    });

    forgotLink.addEventListener("click", function () {
      form.hidden = true;
      switchButton.hidden = true;
      forgotLink.hidden = true;
      forgotPanel.hidden = false;
      document.querySelector("#resetIdentifier").value = emailInput.value.trim();
      resetMessage.textContent = "";
    });

    document.querySelector("#backToLogin").addEventListener("click", function () {
      forgotPanel.hidden = true;
      form.hidden = false;
      switchButton.hidden = false;
      showMode("login");
    });

    document.querySelector("#sendResetOtp").addEventListener("click", async function () {
      resetMessage.style.color = "#9a3b3b";
      resetMessage.textContent = "";
      try {
        const response = await fetch("/api/auth/reset/send-code", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier: document.querySelector("#resetIdentifier").value.trim() })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "OTP request nahi ho saki.");
        resetOtpFields.hidden = false;
        resetMessage.style.color = "#315c4d";
        resetMessage.textContent = result.message || "OTP registered mobile par bhej diya.";
      } catch (error) { resetMessage.textContent = error.message; }
    });

    document.querySelector("#saveNewPassword").addEventListener("click", async function () {
      resetMessage.style.color = "#9a3b3b";
      resetMessage.textContent = "";
      const newPassword = document.querySelector("#newPassword").value;
      const confirmPassword = document.querySelector("#confirmNewPassword").value;
      if (newPassword !== confirmPassword) {
        resetMessage.textContent = "Dono password ek jaise dalo.";
        return;
      }
      try {
        const response = await fetch("/api/auth/reset/verify-code", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: document.querySelector("#resetIdentifier").value.trim(),
            code: document.querySelector("#resetOtp").value.trim(),
            newPassword: newPassword
          })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Password update nahi hua.");
        resetMessage.style.color = "#315c4d";
        resetMessage.textContent = "Password update ho gaya. Ab naye password se sign in karo.";
      } catch (error) { resetMessage.textContent = error.message; }
    });

document.querySelectorAll('input[type="password"]').forEach(function (passwordInput) {
    const showButton = document.createElement("button");

    showButton.type = "button";
    showButton.textContent = "Show password";
    showButton.style.marginTop = "6px";
    showButton.style.marginBottom = "12px";

    showButton.addEventListener("click", function () {
      if (passwordInput.type === "password") {
        passwordInput.type = "text";
        showButton.textContent = "Hide password";
      } else {
        passwordInput.type = "password";
        showButton.textContent = "Show password";
      }
    });

    passwordInput.insertAdjacentElement("afterend", showButton);
  });

// Yaad rakhte hain ki demo mein kaunsa view chuna gaya.
document.querySelectorAll("[data-role]").forEach(function (card) {
  card.addEventListener("click", function () {
    localStorage.setItem("bloom-demo-role", card.dataset.role);
  });
});
