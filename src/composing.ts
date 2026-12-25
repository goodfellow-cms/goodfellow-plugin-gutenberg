/**
 * Whether a key is an input method's, which someone is choosing characters with, as in Japanese or Chinese, so its
 * Enter only confirms them. `isComposing` says so, and Safari, which ends the composing just before its Enter, gives
 * that key's `keyCode` as 229.
 */
export function isComposing(event: Pick<KeyboardEvent, "isComposing" | "keyCode">): boolean {
  return event.isComposing || event.keyCode === 229;
}
