import { copyFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const source = require.resolve("bootstrap/dist/css/bootstrap.min.css");
const target = new URL("../public/bootstrap.min.css", import.meta.url);
copyFileSync(source, target);
