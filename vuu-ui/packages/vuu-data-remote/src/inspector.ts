/**
 * Adds the inspector script to a build that would otherwise leave it out,
 * such as a production build of a developer tool. Import it before the app opens
 * its Vuu connection:
 *
 *   import "@vuu-ui/vuu-data-remote/inspector";
 */
import { inspectorSourceCode } from "./inlined-worker";
import { enableInspector } from "./inspector-hook";

enableInspector(inspectorSourceCode);
