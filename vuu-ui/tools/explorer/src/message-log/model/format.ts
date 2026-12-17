const number = new Intl.NumberFormat("en");
const oneDecimal = new Intl.NumberFormat("en", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

export const formatNumber = (value: number) => number.format(value);

export const formatDecimal = (value: number) => oneDecimal.format(value);

export const plural = (count: number, noun: string) =>
  `${formatNumber(count)} ${noun}${count === 1 ? "" : "s"}`;

export const formatSize = (size: number) => {
  if (size < 1_000_000) return `${formatDecimal(size / 1000)} KB`;
  return `${formatDecimal(size / 1_000_000)} MB`;
};

export const formatMs = (ms: number) =>
  ms < 1000 ? `${Math.round(ms)} ms` : `${formatDecimal(ms / 1000)} s`;

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

export const formatTime = (time: number, withMs = false) => {
  const date = new Date(time);
  const seconds = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return withMs ? `${seconds}.${pad(date.getMilliseconds(), 3)}` : seconds;
};

export const formatDuration = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};
