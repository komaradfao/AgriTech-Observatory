// The Analytics placeholder uses the captured HTML shell without React hydration.
const dropdowns = [...document.querySelectorAll(".dropdown-toggle[aria-controls]")];
const navigationToggle = document.querySelector(".navbar-toggler");
const navigation = document.getElementById(navigationToggle.getAttribute("aria-controls"));

function showMenu(trigger, open) {
  trigger.setAttribute("aria-expanded", String(open));
  trigger.classList.toggle("show", open);
  trigger.parentElement.classList.toggle("show", open);
  document.getElementById(trigger.getAttribute("aria-controls")).classList.toggle("show", open);
}

for (const trigger of dropdowns) {
  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    const willOpen = trigger.getAttribute("aria-expanded") === "false";
    for (const menu of dropdowns) showMenu(menu, menu === trigger && willOpen);
  });
  if (trigger.tagName === "A") {
    trigger.addEventListener("keydown", (event) => {
      if (event.key === " ") {
        event.preventDefault();
        trigger.click();
      }
    });
  }
}

document.addEventListener("click", (event) => {
  for (const menu of dropdowns) {
    if (!menu.parentElement.contains(event.target)) showMenu(menu, false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const openMenu = dropdowns.find((menu) => menu.getAttribute("aria-expanded") === "true");
  if (openMenu) {
    showMenu(openMenu, false);
    openMenu.focus();
  }
});

navigationToggle.addEventListener("click", () => {
  const open = navigation.classList.toggle("show");
  navigationToggle.classList.toggle("collapsed", !open);
  navigationToggle.setAttribute("aria-expanded", String(open));
});
