// Minimal DOM construction helper.
//
// Everything dynamic goes in through `text`, which sets textContent, so values
// taken from a page URL or an Instagram response are never parsed as markup.

/**
 * @param {string} tag
 * @param {Object} [props] - `class`, `text`, `hidden`, `on<Event>` handlers,
 *                           anything else becomes an attribute.
 * @param {Node|string|Array<Node|string>} [children]
 * @returns {HTMLElement}
 */
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;

    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "hidden") node.hidden = Boolean(value);
    else if (key === "disabled") node.disabled = Boolean(value);
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      node.setAttribute(key, value);
    }
  }

  for (const child of [].concat(children)) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child);
  }

  return node;
}

/** Replace a container's contents with the given nodes. */
export function replace(container, ...nodes) {
  container.replaceChildren(...nodes.filter(Boolean));
}

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Same shape as el(), for SVG. Needed because SVG elements must be created in
 * their own namespace; createElement would produce an inert HTML element.
 */
export function svg(tag, props = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(props)) {
    if (value !== undefined && value !== null) node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) {
    if (child) node.append(child);
  }
  return node;
}
