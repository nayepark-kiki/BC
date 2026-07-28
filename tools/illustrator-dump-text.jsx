var TEMPLATE_AI = "/Users/eunjeelee/Desktop/인쇄물/2026 명함/김용민.ai";
var OUTPUT_JSON = "/Users/eunjeelee/Desktop/2026/BC/generated/illustrator-text-dump.json";

function esc(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\r").replace(/\n/g, "\\n");
}

var doc = app.open(new File(TEMPLATE_AI));
var rows = [];
for (var i = 0; i < doc.textFrames.length; i++) {
  var frame = doc.textFrames[i];
  rows.push(
    '{"index":' + i +
      ',"contents":"' + esc(frame.contents) + '"' +
      ',"left":' + frame.left +
      ',"top":' + frame.top +
      ',"width":' + frame.width +
      ',"height":' + frame.height +
      '}'
  );
}

var out = new File(OUTPUT_JSON);
out.encoding = "UTF-8";
out.open("w");
out.write("[" + rows.join(",\n") + "]");
out.close();
doc.close(SaveOptions.DONOTSAVECHANGES);
