import { parseReport, REPORT_ELEMENT_ID } from "./document/embedded-report.js";
import { mountViewer } from "./render/app.js";

const embedded = document.querySelector(`#${REPORT_ELEMENT_ID}`);
if (embedded === null) {
  throw new Error("The page has no embedded report.");
}
mountViewer(parseReport(embedded.textContent ?? ""));
