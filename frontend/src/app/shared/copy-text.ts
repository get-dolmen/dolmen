import { Clipboard } from '@wailsio/runtime';

/** Copies text through the native clipboard, falling back to the browser's. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await Clipboard.SetText(text);
    return true;
  } catch {
    // Fall through to the browser clipboard.
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
