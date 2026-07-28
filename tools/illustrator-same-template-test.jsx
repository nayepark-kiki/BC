var TEMPLATE_AI = "/Users/eunjeelee/Desktop/인쇄물/2026 명함/김용민.ai";
var OUTPUT_PDF = "/Users/eunjeelee/Desktop/2026/BC/generated/illustrator-same-template-test.pdf";

function replaceExact(doc, fromText, toText) {
  for (var i = 0; i < doc.textFrames.length; i++) {
    if (String(doc.textFrames[i].contents) === fromText) {
      doc.textFrames[i].contents = toText;
    }
  }
}

function outlineAllText(doc) {
  for (var i = doc.textFrames.length - 1; i >= 0; i--) {
    try {
      doc.textFrames[i].createOutline();
    } catch (e) {}
  }
}

function savePdf(doc, outputPath) {
  var file = new File(outputPath);
  var options = new PDFSaveOptions();
  options.viewAfterSaving = false;
  options.preserveEditability = false;
  doc.saveAs(file, options);
}

app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
var doc = app.open(new File(TEMPLATE_AI));
replaceExact(doc, "김용민", "김용민");
replaceExact(doc, "Yong min Kim ", "Yong min Kim ");
replaceExact(doc, "수석연구원 / Product Owner", "수석연구원 / Product Owner");
replaceExact(doc, "Service Team", "Service Team");
replaceExact(doc, "010 4753 0865", "010 4753 0865");
replaceExact(doc, "yongmin@deepfine.com", "yongmin@deepfine.com");
replaceExact(doc, "070 4633 2489", "070 4633 2489");
outlineAllText(doc);
savePdf(doc, OUTPUT_PDF);
doc.close(SaveOptions.DONOTSAVECHANGES);
