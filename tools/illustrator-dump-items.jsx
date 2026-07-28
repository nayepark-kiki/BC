var INPUT_AI = "/Users/eunjeelee/Desktop/2026/BC/generated/sample-text-replaced-card.ai";
var OUTPUT_JSON = "/Users/eunjeelee/Desktop/2026/BC/generated/illustrator-items-dump.json";

function esc(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\r").replace(/\n/g, "\\n");
}

function walk(item, rows, depth) {
  var bounds = item.geometricBounds;
  rows.push(
    '{"typename":"' + esc(item.typename) + '"' +
      ',"name":"' + esc(item.name || "") + '"' +
      ',"contents":"' + esc(item.contents || "") + '"' +
      ',"depth":' + depth +
      ',"left":' + bounds[0] +
      ',"top":' + bounds[1] +
      ',"right":' + bounds[2] +
      ',"bottom":' + bounds[3] +
      '}'
  );
  if (item.pageItems) {
    for (var i = 0; i < item.pageItems.length; i++) {
      walk(item.pageItems[i], rows, depth + 1);
    }
  }
}

var doc = app.open(new File(INPUT_AI));
var rows = [];
for (var i = 0; i < doc.pageItems.length; i++) {
  walk(doc.pageItems[i], rows, 0);
}
var out = new File(OUTPUT_JSON);
out.encoding = "UTF-8";
out.open("w");
out.write("[" + rows.join(",\n") + "]");
out.close();
doc.close(SaveOptions.DONOTSAVECHANGES);
