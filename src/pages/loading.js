import "@fontsource-variable/geist";
import "@fontsource-variable/manrope";
import "../styles/pages/loading.css";
import london from "../assets/images/london.webp";
import howPhoto from "../assets/images/backdrop-ticket.webp";
import { mountPage } from "../app.js";

mountPage({
  photo: london,
  framing: "portrait",
  photoOpacity: .48,
  restAlpha: 0,
  howPhoto,
  intro: "loading"
});
