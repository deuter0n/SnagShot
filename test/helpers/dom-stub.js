// A DOM small enough to render the grid into.
//
// src/grid.js builds real elements, so without this it has no test coverage
// at all - which is how a missing function once shipped past a green suite.
// This covers exactly what src/dom.js touches, and nothing more.

class StubElement {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.listeners = {};
    this.text = "";
  }

  append(...nodes) {
    for (const node of nodes) this.children.push(node);
  }

  replaceChildren(...nodes) {
    this.children = nodes;
  }

  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }

  addEventListener(type, handler) {
    (this.listeners[type] ??= []).push(handler);
  }

  set className(value) { this.attrs.class = value; }
  get className() { return this.attrs.class ?? ""; }

  set textContent(value) { this.text = String(value); }
  get textContent() { return this.text; }

  get classList() { return new Set(this.className.split(" ").filter(Boolean)); }
}

/** Install the stub; returns a teardown. */
export function installDom() {
  globalThis.document = {
    createElement: (tag) => new StubElement(tag),
    createElementNS: (_ns, tag) => new StubElement(tag),
  };
  return () => { delete globalThis.document; };
}

/** Every node in the tree, root first. */
export function flatten(node, out = []) {
  out.push(node);
  for (const child of node.children ?? []) {
    if (child && typeof child === "object") flatten(child, out);
  }
  return out;
}

export const byClass = (root, name) =>
  flatten(root).filter((n) => n.classList?.has(name));

export const byTag = (root, tag) =>
  flatten(root).filter((n) => n.tag === tag);

/** All text in a subtree, joined. */
export const textOf = (node) =>
  flatten(node).map((n) => n.text).filter(Boolean).join(" ");
