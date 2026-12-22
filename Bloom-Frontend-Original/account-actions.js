// Deleting an account is separate from signing out and requires the current password.
document.querySelectorAll("[data-account-delete]").forEach(function (form) {
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const password = form.querySelector("[data-delete-password]").value;
    const confirmation = form.querySelector("[data-delete-confirmation]").value.trim();
    const status = form.querySelector("[data-delete-status]");
    const button = form.querySelector("button[type=submit]");
    if (confirmation !== "DELETE") {
      status.textContent = "Type DELETE exactly to confirm account removal.";
      return;
    }
    if (!window.confirm("Permanently delete this account and its related data? This cannot be undone.")) return;

    button.disabled = true;
    status.textContent = "Deleting account and saved data…";
    try {
      const response = await fetch("/api/auth/account", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmation })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Account could not be deleted.");
      window.location.replace("../login/index.html");
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
    }
  });
});
