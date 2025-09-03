export function getSelectorUpdated(elm: any): string {
  const selectors: string[] = [];

  // Strategy 1: Unique ID
  if (elm.id && document.querySelectorAll(`#${CSS.escape(elm.id)}`).length === 1) {
    selectors.push(`#${CSS.escape(elm.id)}`);
  }

  // Strategy 2: Unique attribute combination
  const attributes = ["data-testid", "data-id", "name", "title"];
  for (const attr of attributes) {
    const value = elm.getAttribute(attr);
    if (value) {
      const selector = `[${attr}="${CSS.escape(value)}"]`;
      if (document.querySelectorAll(selector).length === 1) {
        selectors.push(selector);
      }
    }
  }

  // Strategy 3: Text content (for buttons, links)
  if (["A", "BUTTON", "SPAN"].includes(elm.tagName) && elm.textContent) {
    const text = elm.textContent.trim();
    if (text.length < 50) {
      // Reasonable length
      const textSelector = `${elm.tagName.toLowerCase()}:contains("${text}")`;
      // Note: :contains() is not standard CSS, would need custom implementation
    }
  }

  // Strategy 4: Structural path (your original approach)
  selectors.push(getStructuralSelector(elm));

  // Return the shortest reliable selector
  return selectors.reduce((shortest, current) => (current.length < shortest.length ? current : shortest));
}

function getStructuralSelector(elm: HTMLElement): string {
  // Your original function with escaping
  if (elm.tagName === "BODY") return "body";

  const parent = elm.parentElement;
  if (!parent) return elm.tagName.toLowerCase();

  const siblings = Array.from(parent.children);
  const index = siblings.indexOf(elm);

  return `${getStructuralSelector(parent)} > :nth-child(${index + 1})`;
}
