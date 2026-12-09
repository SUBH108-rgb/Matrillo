// The role cards open the matching preview pages.
document.querySelectorAll(".role-card").forEach((card) => {
  card.addEventListener("click", () => {
    localStorage.setItem("bloom-last-view", card.querySelector(".role-title").textContent);
  });
});
