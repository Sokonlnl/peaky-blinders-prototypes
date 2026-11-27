import "@fontsource-variable/geist";
import "@fontsource-variable/manrope";
import "../styles/pages/sign-in.css";
import photo from "../assets/images/backdrop-cursor.webp";
import smoke from "../assets/images/smoke.webp";
import { createBackdrop } from "../features/backdrop.js";
import { renderStars } from "../features/chrome.js";
import { initFilmGrain } from "../features/film-grain.js";
import { initGroundMist } from "../features/ground-mist.js";
import { initSignIn } from "../features/sign-in.js";

// The same screen as the TV version, with the sign-in card in the middle.
const stage = document.querySelector("#stage");
const card = document.querySelector(".auth");

renderStars(stage);
createBackdrop({ stage, photo, smoke, framing: "fill", photoOpacity: .66, restAlpha: 0 });
initFilmGrain(stage, { opacity: .12, size: .8 });
initGroundMist({ stage, followViewport: false })?.();
card.style.setProperty("--auth-photo", `url("${photo}")`);
initSignIn(card);
