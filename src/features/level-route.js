import { clamp, smoothstep } from "../lib/math.js";

const TRAIL_END = .42;

export function initLevelRoute(section) {
  const route = section.querySelector(".levels-route");
  const stops = [...route.querySelectorAll(".level")].map(element => ({
    element,
    heading: element.querySelector(".level-heading"),
    anchor: 0
  }));
  const lastStop = stops.length - 1;
  let start = 0;
  let stepDistance = 1;
  let holdDistance = 0;
  let lineTop = 0;
  let lineLength = 0;
  let rowGap = 0;

  function measure(panelHeight) {
    const routeHeight = route.clientHeight;
    let above = 0;
    let below = 0;
    for (const stop of stops) {
      stop.anchor = stop.heading.offsetHeight / 2;
      above = Math.max(above, stop.anchor);
      below = Math.max(below, stop.element.offsetHeight - stop.anchor);
    }
    start = section.offsetTop;
    stepDistance = clamp(panelHeight * .44, 132, 230);
    holdDistance = stepDistance * (lastStop + TRAIL_END);
    lineTop = clamp(above + 6, routeHeight * .15, routeHeight * .36);
    const lineBottom = clamp(below + 6, routeHeight * .18, routeHeight * .54);
    lineLength = routeHeight - lineTop - lineBottom;
    rowGap = Math.max(74, routeHeight * .4);
    section.style.setProperty("--levels-hold", `${holdDistance}px`);
    route.style.setProperty("--levels-line-top", `${lineTop}px`);
    route.style.setProperty("--levels-line-bottom", `${lineBottom}px`);
  }

  function render(travel, instant) {
    // Cancel the panel's upward movement for as long as the route is active.
    const relative = travel - start;
    const pinned = clamp(relative, 0, holdDistance);
    section.style.setProperty("--levels-pin", `${pinned}px`);

    const position = clamp(relative / stepDistance, -.8, lastStop + TRAIL_END);
    const progress = instant ? Math.round(position) : position;
    const markerY = lineTop + lineLength * clamp(progress / lastStop, 0, 1);
    route.style.setProperty("--levels-marker-y", `${markerY}px`);

    stops.forEach(({ element, anchor }, index) => {
      const distance = index - progress;
      const opacity = 1 - smoothstep(.12, .76, Math.abs(distance));
      element.style.setProperty("--level-y", `${markerY + distance * rowGap - anchor}px`);
      element.style.setProperty("--level-opacity", opacity);
    });
  }

  return { measure, render, route };
}
