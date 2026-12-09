import { useRef } from "react";

/**
 * Returns a handler that distinguishes single from double activations.
 * Works for mouse and touch alike (we cannot rely on `dblclick` on touch screens).
 */
export function useDoubleTap(
  onDouble: (key: string) => void,
  onSingle?: (key: string, e: React.MouseEvent) => void,
  delay = 340,
) {
  const last = useRef<{ key: string; t: number }>({ key: "", t: 0 });
  return (key: string, e: React.MouseEvent) => {
    const t = Date.now();
    if (last.current.key === key && t - last.current.t < delay) {
      last.current = { key: "", t: 0 };
      onDouble(key);
    } else {
      last.current = { key, t };
      onSingle?.(key, e);
    }
  };
}
