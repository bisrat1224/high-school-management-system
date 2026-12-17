/**
 * Small helpers for building page elements safely.
 * Text goes in with textContent (never innerHTML), so names or messages can never inject markup.
 */
export function el(tag, { className, text, attrs } = {}, children = []) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  for (const [name, value] of Object.entries(attrs ?? {})) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** A label above a form control, with an optional hint line below it. The control needs an id. */
export function labelledField(labelText, control, hint) {
  return el("div", { className: "field" }, [
    el("label", { text: labelText, attrs: { for: control.id } }),
    control,
    ...(hint ? [hint] : []),
  ]);
}
