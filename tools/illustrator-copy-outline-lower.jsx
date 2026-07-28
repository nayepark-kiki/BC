/*
  Opens the previously generated editable AI file, copies only the editable
  front-side text down into the "Font Outline 적용" area, outlines those copies,
  and saves a new AI file. The editable upper text remains editable.
*/

var DATA_PATH = $.getenv("BC_CARD_DATA_PATH") || "/Users/eunjeelee/Desktop/2026/BC/generated/illustrator-card-data.json";
var LOWER_ROW_OFFSET = -344;

function readJson(path) {
  var file = new File(path);
  file.encoding = "UTF-8";
  if (!file.exists) throw new Error("Missing data file: " + path);
  file.open("r");
  var raw = file.read();
  file.close();
  return eval("(" + raw + ")");
}

function isFrontCardText(frame) {
  var left = frame.left;
  var contents = String(frame.contents);
  if (contents === "Font Outline 적용") return false;
  if (contents === "XR Glasses ・ Spatial Computing") return false;
  return left > 1880 && left < 2050;
}

function isLowerFrontTextArtwork(item) {
  var bounds = item.geometricBounds;
  var left = bounds[0];
  var top = bounds[1];
  var right = bounds[2];
  var bottom = bounds[3];
  var width = right - left;
  var height = top - bottom;

  if (item.typename === "TextFrame") return false;
  if (left < 1888 || right > 2040) return false;
  if (top > -450 || bottom < -650) return false;
  if (width > 130 || height > 80) return false;
  return true;
}

function saveAi(doc, outputPath) {
  var file = new File(outputPath);
  var options = new IllustratorSaveOptions();
  options.pdfCompatible = true;
  options.compressed = true;
  doc.saveAs(file, options);
}

app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;

var data = readJson(DATA_PATH);
var doc = app.open(new File(data.editableAi || data.outputAi));
var copied = [];

// Remove the existing outlined text from the lower front card. Keep guides,
// borders, QR code, and the right-side back design.
for (var r = doc.pageItems.length - 1; r >= 0; r--) {
  if (isLowerFrontTextArtwork(doc.pageItems[r])) {
    try {
      doc.pageItems[r].remove();
    } catch (e) {}
  }
}

// Collect first because duplicating changes doc.textFrames.
for (var i = 0; i < doc.textFrames.length; i++) {
  if (isFrontCardText(doc.textFrames[i])) {
    copied.push(doc.textFrames[i]);
  }
}

for (var j = 0; j < copied.length; j++) {
  var source = copied[j];
  var duplicate = source.duplicate();
  duplicate.translate(0, LOWER_ROW_OFFSET);
  var outlined = duplicate.createOutline();
  try {
    outlined.zOrder(ZOrderMethod.BRINGTOFRONT);
  } catch (e) {}
}

saveAi(doc, data.outlineAi);
doc.close(SaveOptions.DONOTSAVECHANGES);
app.open(new File(data.outlineAi));
