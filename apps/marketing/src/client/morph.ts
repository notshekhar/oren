/**
 * Brings an element's content to new markup by changing only what differs, so
 * focus and CSS transitions survive a redraw.
 */
const keyOf = (node: Node): string | undefined => (node instanceof HTMLElement ? node.dataset.key : undefined);

const isSame = (left: Node, right: Node): boolean => left.nodeName === right.nodeName && keyOf(left) === keyOf(right);

function syncAttributes(from: Element, to: Element): void {
  for (const { name } of [...from.attributes]) {
    if (!to.hasAttribute(name)) from.removeAttribute(name);
  }
  for (const { name, value } of [...to.attributes]) {
    if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  }
}

function syncNode(from: Node, to: Node): void {
  if (from instanceof Element && to instanceof Element) {
    syncAttributes(from, to);
    syncChildren(from, to);
  } else if (from.nodeValue !== to.nodeValue) {
    from.nodeValue = to.nodeValue;
  }
}

function syncChildren(from: Element, to: Element): void {
  let current: ChildNode | null = from.firstChild;
  for (const wanted of [...to.childNodes]) {
    const key = keyOf(wanted);
    const kept = key === undefined ? current : [...from.childNodes].find((node) => keyOf(node) === key);
    if (kept && isSame(kept, wanted)) {
      while (current && current !== kept) current = removeAndNext(current);
      syncNode(kept, wanted);
      current = kept.nextSibling;
    } else {
      from.insertBefore(wanted, current);
    }
  }
  while (current) current = removeAndNext(current);
}

function removeAndNext(node: ChildNode): ChildNode | null {
  const next = node.nextSibling;
  node.remove();
  return next;
}

export function morph(element: Element, markup: string): void {
  const wanted = element.cloneNode(false) as Element;
  wanted.innerHTML = markup;
  syncChildren(element, wanted);
}
