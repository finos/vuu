import { useCallback, useState } from "react";

/** The content size of an element, as it changes. */
export const useSize = () => {
  const [size, setSize] = useState({ height: 0, width: 0 });
  const ref = useCallback((element: HTMLElement | null) => {
    if (element) {
      const observer = new ResizeObserver(([{ contentRect }]) => {
        const { height, width } = contentRect;
        setSize({ height, width });
      });
      observer.observe(element);
      return () => observer.disconnect();
    }
  }, []);
  return { ...size, ref };
};
