import "@fontsource-variable/geist";
import "@fontsource-variable/manrope";
import "../styles/pages/tv.css";
import photo from "../assets/images/backdrop-cursor.webp";
import { mountPage } from "../app.js";

mountPage({
  photo,
  framing: "fill",
  photoOpacity: .66,
  restAlpha: 0,
  intro: "tv",
  cursorTitle: true
});
