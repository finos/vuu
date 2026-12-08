import fs from "fs";
import { execSync } from "child_process";

console.log(`mobile build ...`);
fs.copyFileSync("./src-mobile/css/custom-mobile.css", "./src/css/custom.css");
fs.copyFileSync(
  "./src-mobile/css/docs-pages-mobile.css",
  "./src/css/docs-pages.css"
);
fs.copyFileSync("./src-mobile/pages/index-mobile.js", "./src/pages/index.js");
fs.copyFileSync(
  "./src-mobile/hooks/useScrollPosition-mobile.js",
  "./src/hooks/useScrollPosition.js"
);
execSync("docusaurus build --config ./docusaurus.config.mobile.js", {
  stdio: "inherit",
});

console.log(`desktop build ...`);
fs.copyFileSync("./src-desktop/css/custom-desktop.css", "./src/css/custom.css");
fs.copyFileSync(
  "./src-desktop/css/docs-pages-desktop.css",
  "./src/css/docs-pages.css"
);
fs.copyFileSync("./src-desktop/pages/index-desktop.js", "./src/pages/index.js");
fs.copyFileSync(
  "./src-desktop/hooks/useScrollPosition-desktop.js",
  "./src/hooks/useScrollPosition.js"
);
// prettier-ignore
fs.copyFileSync("./src-desktop/theme/Footer/Footer.css", "./src/theme/Footer/Footer.css");
// prettier-ignore
fs.copyFileSync("./src-desktop/theme/Footer/index.js", "./src/theme/Footer/index.js");

execSync(
  "docusaurus build --config ./docusaurus.config.desktop.js --out-dir ./build/desktop",
  { stdio: "inherit" },
);
