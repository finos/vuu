import { LayoutModel, WithType } from "@vuu-ui/vuu-utils";
import { ReactElement } from "react";
import { LayoutJSON } from "./componentToJson";

export function typeOf(element?: LayoutModel | WithType): string | undefined {
  if (element) {
    // biome-ignore lint/suspicious/noExplicitAny: element type is a string tag or a component carrying displayName
    const type = element.type as any;
    if (typeof type === "function" || typeof type === "object") {
      const elementName = type.displayName || type.name || type.type?.name;
      if (typeof elementName === "string") {
        return elementName;
      }
    }
    if (typeof element.type === "string") {
      return element.type;
    }
    if (element.constructor) {
      // biome-ignore lint/suspicious/noExplicitAny: displayName is not part of the constructor type
      return (element.constructor as any).displayName as string;
    }
    throw Error(`typeOf unable to determine type of element`);
  }
}

export const isTypeOf = (element: ReactElement, type: string) =>
  typeOf(element) === type;

export const isLayoutJSON = (layout: LayoutJSON): layout is LayoutJSON =>
  layout !== undefined && "type" in layout;
