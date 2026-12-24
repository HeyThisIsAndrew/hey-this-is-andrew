/**
 * While a full-screen view is open, nothing behind it can be reached: not by
 * Tab, not by a screen reader, and not by Tab from inside a video frame, which
 * no key listener on this page can see. `keep` stays reachable (a part of the
 * view that lives elsewhere in the page). Returns the undo.
 */
export function inertOthers(view: HTMLElement, keep: HTMLElement | null = null): () => void {
  const held: HTMLElement[] = [];
  for (let at: HTMLElement | null = view; at && at !== document.body; at = at.parentElement) {
    for (const other of Array.from(at.parentElement?.children ?? [])) {
      if (other === at || other === keep || !(other instanceof HTMLElement) || other.inert || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(other.tagName)) continue;
      other.inert = true;
      held.push(other);
    }
  }
  return () => held.splice(0).forEach((other) => { other.inert = false; });
}
