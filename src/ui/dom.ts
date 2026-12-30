// DOM 구성 도우미. 모든 문자열은 textContent로만 넣어 사용자 입력이 HTML로 해석되지 않게 한다.

export type Child = Node | string | number | false | null | undefined | Child[];
export type Attrs = Record<string, unknown>;

const SVG_NS = "http://www.w3.org/2000/svg";

function setAttributes(element: Element, attrs: Attrs, isSvg: boolean): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") {
      element.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
      continue;
    }
    if (key === "class" || key === "className") {
      element.setAttribute("class", String(value));
      continue;
    }
    if (!isSvg) {
      const htmlElement = element as HTMLElement & { value?: string; checked?: boolean; disabled?: boolean; hidden?: boolean; required?: boolean; readOnly?: boolean; open?: boolean };
      if (key === "value" && "value" in htmlElement) {
        htmlElement.value = String(value);
        if (element.tagName === "INPUT" || element.tagName === "OPTION" || element.tagName === "BUTTON") {
          element.setAttribute("value", String(value));
        }
        continue;
      }
      if (key === "checked" || key === "disabled" || key === "hidden" || key === "required" || key === "readOnly" || key === "open") {
        const attrName = key === "readOnly" ? "readonly" : key.toLowerCase();
        (htmlElement as unknown as Record<string, unknown>)[key] = Boolean(value);
        if (value) element.setAttribute(attrName, "");
        else element.removeAttribute(attrName);
        continue;
      }
      if (key === "selected") {
        (element as HTMLOptionElement).selected = Boolean(value);
        continue;
      }
      if (key === "textContent") {
        element.textContent = String(value);
        continue;
      }
    }
    if (value === true) {
      element.setAttribute(key, "");
    } else {
      element.setAttribute(key, String(value));
    }
  }
}

function appendChildren(parent: Node, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) {
      appendChildren(parent, child);
    } else if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }
}

/** HTML 요소를 만든다. 자식 문자열은 항상 텍스트 노드로 들어간다. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  setAttributes(element, attrs, false);
  appendChildren(element, children);
  return element;
}

/** SVG 요소를 만든다. */
export function s(tag: string, attrs: Attrs = {}, ...children: Child[]): SVGElement {
  const element = document.createElementNS(SVG_NS, tag);
  setAttributes(element, attrs, true);
  appendChildren(element, children);
  return element;
}

export function clear(container: Element): void {
  container.replaceChildren();
}

export function mount(container: Element, ...children: Child[]): void {
  clear(container);
  appendChildren(container, children);
}

export function fragment(...children: Child[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  appendChildren(frag, children);
  return frag;
}

export function qs<T extends Element = HTMLElement>(root: ParentNode, selector: string): T | null {
  return root.querySelector<T>(selector);
}

export function qsa<T extends Element = HTMLElement>(root: ParentNode, selector: string): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

export function focusableElements(root: ParentNode): HTMLElement[] {
  return qsa<HTMLElement>(
    root,
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  ).filter((element) => !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true");
}
