/**
 * Keeps the webview's own context menu (Reload, Inspect Element, Back…) out
 * of the application. It is still offered where it helps: in text fields and
 * on selected text, for Cut, Copy and Paste. Components that draw their own
 * menu call preventDefault first; Monaco and AG Grid handle theirs.
 *
 * The Wails runtime already hides it in release builds, but lets it through
 * in debug builds whatever the page asks, so the rule is enforced here.
 */
export function installContextMenuGuard() {
  window.addEventListener('contextmenu', (event) => {
    if (!event.defaultPrevented && !wantsNativeMenu(event.target)) event.preventDefault();
  });
}

function wantsNativeMenu(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  // xterm.js types through a hidden textarea; the terminal has its own menu.
  if (target.closest('.xterm')) return false;
  if (target instanceof HTMLElement && target.isContentEditable) return true;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return !target.disabled;
  }
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.toString().trim()) return false;
  for (let index = 0; index < selection.rangeCount; index++) {
    if (selection.getRangeAt(index).intersectsNode(target)) return true;
  }
  return false;
}
