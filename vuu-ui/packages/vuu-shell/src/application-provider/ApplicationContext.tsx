import { createContext } from "react";


export interface ApplicationContextProps {
  onUserSettingChanged: (
    propertyName: string,
    value: string | number | boolean,
  ) => void;
  logout?: () => void;
}
console.log("%ccreate application context", "color:red;font-weight:bold;");
export const ApplicationContext = createContext<ApplicationContextProps>({
  onUserSettingChanged: (propertyName: string) =>
    console.warn(
      `Cannot change setting '${propertyName}'.\nDid you forget to declare an ApplicationProvider ?`,
    )
});
