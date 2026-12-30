// 인라인 SVG 아이콘과 브랜드 마크. 외부 아이콘 폰트·이미지 요청이 없다.

import { s } from "./dom.ts";

function icon(paths: string[], viewBox = "0 0 24 24"): SVGElement {
  const svg = s(
    "svg",
    {
      class: "icon",
      viewBox,
      width: "20",
      height: "20",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    },
  );
  for (const d of paths) svg.appendChild(s("path", { d }));
  return svg;
}

export function iconArrowRight(): SVGElement {
  return icon(["M4 12h15", "M13 6l6 6-6 6"]);
}

export function iconArrowLeft(): SVGElement {
  return icon(["M20 12H5", "M11 6l-6 6 6 6"]);
}

export function iconRefresh(): SVGElement {
  return icon(["M20 11a8 8 0 1 0-2.3 6.1", "M20 4v7h-7"]);
}

export function iconClose(): SVGElement {
  return icon(["M6 6l12 12", "M18 6L6 18"]);
}

export function iconPrint(): SVGElement {
  return icon([
    "M7 8V4h10v4",
    "M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2",
    "M7 14h10v6H7z",
  ]);
}

export function iconInfo(): SVGElement {
  return icon(["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 11v5", "M12 7.5h.01"]);
}

export function iconCheck(): SVGElement {
  return icon(["M5 12.5l4.2 4.2L19 7"]);
}

export function iconPlus(): SVGElement {
  return icon(["M12 5v14", "M5 12h14"]);
}

export function iconTrash(): SVGElement {
  return icon(["M4 7h16", "M9 7V4h6v3", "M7 7l1 13h8l1-13", "M10 11v5", "M14 11v5"]);
}

export function iconClock(): SVGElement {
  return icon(["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 7v5l3 2"]);
}

export function iconUsers(): SVGElement {
  return icon([
    "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20",
    "M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
    "M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35",
    "M15.5 4.2a3.5 3.5 0 0 1 0 6.6",
  ]);
}

export function iconBook(): SVGElement {
  return icon(["M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z", "M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"]);
}

export function iconShare(): SVGElement {
  return icon([
    "M12 16V4",
    "M8 8l4-4 4 4",
    "M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4",
  ]);
}

export function iconDownload(): SVGElement {
  return icon([
    "M12 4v12",
    "M8 12l4 4 4-4",
    "M5 18v1a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1",
  ]);
}

export function iconProjector(): SVGElement {
  return icon([
    "M3 5h18v11H3z",
    "M8 20h8",
    "M12 16v4",
    "M7 10.5h.01",
    "M12 8.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
  ]);
}

/** 네 갈래 실 브랜드 마크: 참여·안전·공정·책임을 네 가닥 실로 표현한다. */
export function brandMark(): SVGElement {
  const mark = s(
    "svg",
    { class: "brand-mark", viewBox: "0 0 40 40", width: "36", height: "36", "aria-hidden": "true", focusable: "false" },
    s("rect", { x: "1", y: "1", width: "38", height: "38", rx: "13", class: "brand-mark-bg" }),
    s("path", { d: "M8 13c5-4 9 4 14 0s8-3 11 0", class: "thread-line thread-participation" }),
    s("path", { d: "M8 18.5c5 4 9-4 14 0s8 3 11 0", class: "thread-line thread-safety" }),
    s("path", { d: "M8 24c5-4 9 4 14 0s8-3 11 0", class: "thread-line thread-fairness" }),
    s("path", { d: "M8 29.5c5 4 9-4 14 0s8 3 11 0", class: "thread-line thread-responsibility" }),
  );
  return mark;
}

/** 큰 네 갈래 실 장식(홈·결산용). 장식이므로 aria-hidden. */
export function threadWeave(className = "thread-weave"): SVGElement {
  return s(
    "svg",
    { class: className, viewBox: "0 0 520 150", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" },
    s("path", { d: "M-10 40 C 70 0, 130 80, 215 42 S 360 8, 440 44 S 520 78, 540 38", class: "thread-line thread-participation" }),
    s("path", { d: "M-10 66 C 70 26, 130 106, 215 68 S 360 34, 440 70 S 520 104, 540 64", class: "thread-line thread-safety" }),
    s("path", { d: "M-10 92 C 70 52, 130 132, 215 94 S 360 60, 440 96 S 520 130, 540 90", class: "thread-line thread-fairness" }),
    s("path", { d: "M-10 118 C 70 78, 130 158, 215 120 S 360 86, 440 122 S 520 156, 540 116", class: "thread-line thread-responsibility" }),
  );
}
