// Keep the three patient inbox pages available only to patient accounts.
(async function () {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!response.ok) { location.href = "../login/index.html"; return; }
    const account = await response.json();
    const role = account.user && account.user.role;
    if (role !== "patient") {
      location.href = role === "doctor" ? "../doctor/index.html" : "../family/index.html";
      return;
    }
    if (window.loadCareMessages) window.loadCareMessages();
  } catch (_) { location.href = "../login/index.html"; }
})();
