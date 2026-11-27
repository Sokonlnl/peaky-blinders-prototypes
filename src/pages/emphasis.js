import "@fontsource-variable/geist";
import "@fontsource-variable/manrope";
import "../styles/pages/emphasis.css";
import london from "../assets/images/london.webp";
import howPhoto from "../assets/images/backdrop-ticket.webp";
import { mountPage } from "../app.js";
import { initEmphasis } from "../features/emphasis.js";

const page = mountPage({
  photo: london,
  framing: "portrait",
  photoOpacity: .35,
  restAlpha: .56,
  howPhoto
});

initEmphasis(page);
