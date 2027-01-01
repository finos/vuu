import {
  type DependencyList,
  type EffectCallback,
  useLayoutEffect,
  useRef,
} from "react";

export const useLayoutEffectSkipFirst = (
  func: EffectCallback,
  deps: DependencyList,
) => {
  const goodToGo = useRef(false);
  useLayoutEffect(() => {
    if (goodToGo.current) {
      func();
    } else {
      goodToGo.current = true;
    }
    // biome-ignore lint/correctness/useExhaustiveDependencies: deps are supplied by the caller
  }, deps);
};
