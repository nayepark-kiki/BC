var TEMPLATE_AI = "/Users/eunjeelee/Desktop/인쇄물/2026 명함/김용민.ai";
var OUTPUT_PDF = "/Users/eunjeelee/Desktop/2026/BC/generated/illustrator-save-check.pdf";
var LOG_PATH = "/Users/eunjeelee/Desktop/2026/BC/generated/illustrator-save-check.log";

function log(message) {
  var file = new File(LOG_PATH);
  file.encoding = "UTF-8";
  file.open("a");
  file.writeln(String(new Date()) + " " + message);
  file.close();
}

var reset = new File(LOG_PATH);
reset.open("w");
reset.write("start\n");
reset.close();

app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
log("before open");
var doc = app.open(new File(TEMPLATE_AI));
log("after open");
var file = new File(OUTPUT_PDF);
var options = new PDFSaveOptions();
options.preserveEditability = false;
options.viewAfterSaving = false;
log("before save");
doc.saveAs(file, options);
log("after save");
doc.close(SaveOptions.DONOTSAVECHANGES);
log("after close");
