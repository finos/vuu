import type { DataRow } from "@vuu-ui/vuu-table-types";
import type { TreeIconProvider } from "@vuu-ui/vuu-utils";

export class IconProvider implements TreeIconProvider {
  #iconMap: Record<string, string> = {};
  getIcon = (dataRow: DataRow) => {
    const key = dataRow.key;
    return this.#iconMap[key];
  };
  setIcon(key: string, icon: string) {
    this.#iconMap[key] = icon;
  }
}
