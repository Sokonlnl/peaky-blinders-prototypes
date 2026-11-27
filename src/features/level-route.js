import { clamp, lerp, smoothstep } from "../lib/math.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const STOP_X = [.40, .64, .28, .55, .34, .63];
const BEND_X = [.61, .23, .76, .94, .13, .72, .37];

function drawPath(points, width) {
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index++) {
    const from = points[index];
    const to = points[index + 1];
    const y = fraction => lerp(from.y, to.y, fraction);
    const bend = width * BEND_X[index];

    // The middle turn loops back over the route before continuing down.
    if (index === 3) {
      path += ` C ${from.x} ${y(.18)}, ${width * .12} ${y(.30)}, ${width * .32} ${y(.57)}`;
      path += ` C ${width * .43} ${y(.72)}, ${bend} ${y(.64)}, ${width * .86} ${y(.50)}`;
      path += ` C ${width * .68} ${y(.33)}, ${width * .58} ${y(.42)}, ${width * .55} ${y(.66)}`;
      path += ` Q ${width * .50} ${y(.84)}, ${to.x} ${to.y}`;
    } else {
      path += ` C ${from.x} ${y(.14)}, ${bend} ${y(.10)}, ${bend} ${y(.40)}`;
      path += ` S ${to.x} ${y(.73)}, ${to.x} ${to.y}`;
    }
  }
  return path;
}

export function initLevelRoute(section, ink) {
  const heading = section.querySelector(".section-head");
  const route = section.querySelector(".levels-route");
  const stops = [...route.querySelectorAll(".level")].map(element => ({
    element,
    name: element.querySelector(".level-name"),
    point: null,
    top: 0
  }));
  const svg = ink.querySelector(".levels-path");
  const geometry = svg.querySelector(".levels-path-ahead");
  const done = svg.querySelector(".levels-path-done");
  const reveal = svg.querySelector(".levels-path-reveal");
  const marker = svg.querySelector(".levels-marker");
  const numbers = svg.querySelector(".levels-numbers");

  for (const [index, stop] of stops.entries()) {
    const node = document.createElementNS(SVG_NS, "g");
    node.setAttribute("class", "levels-node");
    const badge = document.createElementNS(SVG_NS, "circle");
    badge.setAttribute("r", "12");
    const text = document.createElementNS(SVG_NS, "text");
    text.textContent = index + 1;
    node.append(badge, text);
    numbers.append(node);
    stop.node = node;
  }

  let sectionStart = 0;
  let routeStart = 0;
  let headingBottom = 0;
  let headingHold = 0;
  let focusY = 0;
  let routeHeight = 0;
  let length = 0;
  let samples = [];
  let checkpoints = [];

  function measure(panelHeight, panelTop) {
    sectionStart = section.offsetTop;
    routeStart = sectionStart + route.offsetTop;
    headingBottom = heading.offsetTop + heading.offsetHeight + 3;
    routeHeight = route.offsetHeight;
    const width = clamp(route.clientWidth * .17, 56, 138);

    stops.forEach((stop, index) => {
      const x = width * STOP_X[index];
      stop.top = stop.element.offsetTop;
      const y = stop.top + stop.name.offsetHeight / 2;
      stop.point = { x, y };
      stop.node.setAttribute("transform", `translate(${x} ${y})`);
    });
    const first = stops[0].point.y;
    const last = stops.at(-1).point.y;
    headingHold = Math.max(0, route.offsetTop + last - headingBottom - 16);
    focusY = Math.max(route.offsetTop + first, panelHeight * .55);

    ink.style.top = `${panelTop}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${routeHeight}`);
    svg.style.width = `${width}px`;
    svg.style.height = `${routeHeight}px`;
    const points = [{ x: width * .53, y: 0 }, ...stops.map(stop => stop.point), { x: width * .49, y: routeHeight }];
    const path = drawPath(points, width);
    for (const segment of [geometry, done, reveal]) segment.setAttribute("d", path);
    length = geometry.getTotalLength();
    const count = Math.max(1, Math.ceil(length / 4));
    samples = Array.from({ length: count + 1 }, (_, index) => {
      const distance = length * index / count;
      const { x, y } = geometry.getPointAtLength(distance);
      return { x, y, distance };
    });
    checkpoints = points.map(point => {
      let bestDistance = Infinity;
      let nearest = samples[0];
      for (const sample of samples) {
        const error = (point.x - sample.x) ** 2 + (point.y - sample.y) ** 2;
        if (error >= bestDistance) continue;
        bestDistance = error;
        nearest = sample;
      }
      return { y: point.y, distance: nearest.distance };
    });
  }

  function render(travel) {
    const pin = clamp(travel - sectionStart, 0, headingHold);
    const cut = Math.max(0, sectionStart - travel + pin + headingBottom);
    const routeY = routeStart - travel;
    // Only the line uses the taller window, so it can pass behind the fixed CTA.
    heading.style.setProperty("--levels-heading-y", `${pin}px`);
    ink.style.setProperty("--levels-ink-cut", `${cut}px`);
    svg.style.setProperty("--levels-ink-y", `${routeY}px`);

    const cursorY = clamp(focusY - routeY, 0, routeHeight);
    const upper = Math.max(1, checkpoints.findIndex(point => point.y >= cursorY));
    const from = checkpoints[upper - 1];
    const to = checkpoints[upper];
    const fraction = (cursorY - from.y) / (to.y - from.y);
    const distance = lerp(from.distance, to.distance, fraction);
    const position = distance / length * (samples.length - 1);
    const lowerSample = Math.min(samples.length - 2, Math.floor(position));
    const a = samples[lowerSample];
    const b = samples[lowerSample + 1];
    reveal.setAttribute("stroke-dasharray", `${distance} ${length + 1}`);
    marker.setAttribute("cx", lerp(a.x, b.x, position - lowerSample));
    marker.setAttribute("cy", lerp(a.y, b.y, position - lowerSample));

    for (const stop of stops) {
      const visibleY = routeY + stop.top;
      const fadeOut = smoothstep(-6, 16, visibleY - cut);
      const enter = 1 - .9 * smoothstep(12, 102, stop.point.y - cursorY);
      stop.element.style.setProperty("--level-opacity", fadeOut * enter);
      stop.node.toggleAttribute("data-passed", stop.point.y <= cursorY);
    }
  }

  return { measure, render, route };
}
