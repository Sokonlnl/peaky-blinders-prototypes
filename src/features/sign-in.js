const PROTOTYPE_NOTE = "Prototype only: sign-in connects in the live build.";

/**
 * Sign-in page: the options step, then the email form at #email. The hash keeps
 * the browser's back button working. Nothing is sent anywhere; actions that would
 * leave the prototype show a short note instead.
 */
export function initSignIn(root) {
  const steps = [...root.querySelectorAll("[data-step]")];
  const status = root.querySelector(".auth-status");
  const form = root.querySelector(".auth-form");
  const inputs = [...form.querySelectorAll("input")];
  const emailOption = root.querySelector('[data-method="email"]');
  let openedHere = false;

  const say = message => { status.textContent = message; };

  function show(name, moveFocus) {
    for (const step of steps) step.hidden = step.dataset.step !== name;
    root.dataset.step = name;
    say("");
    if (name === "options") openedHere = false;
    if (!moveFocus) return;
    if (name === "email") inputs[0].focus();
    else emailOption.focus();
  }

  const fromHash = moveFocus => show(location.hash === "#email" ? "email" : "options", moveFocus);

  for (const option of root.querySelectorAll("[data-method]")) {
    option.addEventListener("click", () => {
      if (option.dataset.method !== "email") return say(PROTOTYPE_NOTE);
      openedHere = true;
      location.hash = "email";
    });
  }

  root.querySelector("[data-back]").addEventListener("click", () => {
    if (openedHere) return history.back();
    history.replaceState(null, "", location.pathname + location.search);
    show("options", true);
  });

  root.querySelector("[data-register]").addEventListener("click", event => {
    event.preventDefault();
    say(PROTOTYPE_NOTE);
  });

  function check(input) {
    const name = input.labels[0].textContent.toLowerCase();
    const message = input.validity.valueMissing ? `Enter your ${name}.`
      : input.validity.typeMismatch ? "That email address doesn’t look right."
      : "";
    input.setAttribute("aria-invalid", String(Boolean(message)));
    document.getElementById(input.getAttribute("aria-describedby")).textContent = message;
    return !message;
  }

  for (const input of inputs) {
    input.addEventListener("input", () => {
      if (input.getAttribute("aria-invalid") === "true") check(input);
    });
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const invalid = inputs.filter(input => !check(input));
    if (invalid.length) return invalid[0].focus();
    say(PROTOTYPE_NOTE);
  });

  addEventListener("hashchange", () => fromHash(true));
  fromHash(false);
}
