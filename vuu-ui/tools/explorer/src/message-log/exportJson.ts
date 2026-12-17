const pad = (value: number) => String(value).padStart(2, "0");

/** Saves a value as a JSON file, named with the time. */
export const exportJson = (name: string, value: unknown) => {
  const now = new Date();
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}-${time}.json`;
  link.click();
  URL.revokeObjectURL(url);
};
