import type { ReactElement } from "react";

export type ReactComponent = {
  // biome-ignore lint/suspicious/noExplicitAny: modules export components with any props
  (props?: any): ReactElement;
};

export const isModule = (entity: Module | ReactComponent): entity is Module =>
  entity !== undefined && typeof entity !== "function";

export interface Module<T = ReactComponent> {
  [key: string]: Module<T> | T;
}
