import "@fontsource-variable/geist";
import "@fontsource-variable/manrope";
import "../styles/pages/ticket.css";
import photo from "../assets/images/backdrop-ticket.webp";
import { mountPage } from "../app.js";

mountPage({
  photo,
  framing: "wide",
  photoOpacity: .15,
  restAlpha: .56,
  howPhoto: photo
});
