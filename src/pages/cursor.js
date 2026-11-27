import "@fontsource-variable/geist";
import "@fontsource-variable/manrope";
import "../styles/pages/cursor.css";
import photo from "../assets/images/backdrop-cursor.webp";
import howPhoto from "../assets/images/backdrop-ticket.webp";
import { mountPage } from "../app.js";

mountPage({
  photo,
  framing: "fill",
  photoOpacity: .58,
  restAlpha: 0,
  howPhoto,
  intro: "scroll",
  cursorTitle: true
});
