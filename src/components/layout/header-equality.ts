import { isValidElement, type ReactNode } from "react";

function areReactPropsEqual(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    const valA = a[key];
    const valB = b[key];
    if (Object.is(valA, valB)) continue;
    if (key === "children" && isSameHeaderElement(valA as ReactNode, valB as ReactNode)) {
      continue;
    }
    return false;
  }
  return true;
}

export function isSameHeaderElement(a: ReactNode, b: ReactNode): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => isSameHeaderElement(item, b[i]));
  }
  if (!isValidElement(a) || !isValidElement(b)) return false;
  if (a.type !== b.type || a.key !== b.key) return false;
  return areReactPropsEqual(
    a.props as Record<string, unknown>,
    b.props as Record<string, unknown>
  );
}
