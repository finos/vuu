import type { JSXElementConstructor, ReactElement } from "react";
import { LayoutJSON } from "./json-types";

export function isNotNullOrUndefined<T>(
  value: T | undefined | null,
): value is NonNullable<T> {
  return value !== undefined && value !== null;
}

export const isObject = (o: unknown): o is object =>
  typeof o === "object" && o !== null;

export type OptionalProperty<T, K extends keyof T> = Omit<T, K> &
  Partial<Pick<T, K>>;

export type ValueOf<T> = T[keyof T];

/**
 * test whether a given react element implements a custom toJSON
 * serialisation (static) method.
 */
type JsonEnabledJSXElementConstructor<P> = JSXElementConstructor<P> & {
  // biome-ignore lint/suspicious/noExplicitAny: layout JSON of any component type
  toJSON: (el: ReactElement) => LayoutJSON<any>;
};

interface ReactElementWithJSON<
  // biome-ignore lint/suspicious/noExplicitAny: props of any component type
  P = any,
  T extends
    // biome-ignore lint/suspicious/noExplicitAny: element type of any component
    JsonEnabledJSXElementConstructor<any> = JsonEnabledJSXElementConstructor<any>,
> {
  type: T;
  props: P;
  key: string | null;
}
export const elementImplementsJSONSerialization = (
  element: ReactElement,
): element is ReactElementWithJSON =>
  typeof (element.type as JsonEnabledJSXElementConstructor<unknown>).toJSON ===
  "function";
