var TEMPLATE_AI = "/Users/eunjeelee/Desktop/인쇄물/2026 명함/김용민.ai";
var LOG_PATH = "/Users/eunjeelee/Desktop/2026/BC/generated/illustrator-stage-check.log";

function log(message) {
  var file = new File(LOG_PATH);
  file.encoding = "UTF-8";
  file.open("a");
  file.writeln(String(new Date()) + " " + message);
  file.close();
}

function resetLog() {
  var file = new File(LOG_PATH);
  file.encoding = "UTF-8";
  file.open("w");
  file.writeln("start");
  file.close();
}

app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
resetLog();
log("before open");
var doc = app.open(new File(TEMPLATE_AI));
log("after open textFrames=" + doc.textFrames.length);
log("before outline");
for (var i = doc.textFrames.length - 1; i >= 0; i--) {
  log("outline index=" + i + " contents=" + doc.textFrames[i].contents);
  try {
    doc.textFrames[i].createOutline();
  } catch (e) {
    log("outline error index=" + i + " " + e);
  }
}
log("after outline remaining=" + doc.textFrames.length);
doc.close(SaveOptions.DONOTSAVECHANGES);
log("after close");
