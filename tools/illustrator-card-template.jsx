/*
  Illustrator automation script for Deep.Fine business cards.

  Usage inside Illustrator:
  1. Open the template AI file.
  2. Edit DATA below or have Codex generate a one-off copy of this script.
  3. File > Scripts > Other Script... and select this file.

  The script replaces known text from the 김용민 template, converts all text
  to outlines, and saves a print PDF without changing the artboard size.
*/

var DATA = {
  name: "박나예",
  englishName: "Naye Park",
  title: "대표",
  team: "Business Team",
  phone: "010 1111 2222",
  emailLocal: "naye",
  extension: "070 1234 5678",
  outputPdf: "~/Desktop/박나예_명함_outline.pdf"
};

function deepfineEmail(localPart) {
  if (!localPart) return "";
  return localPart.indexOf("@") >= 0 ? localPart : localPart + "@deepfine.com";
}

function replaceTextFrames(doc, replacements) {
  for (var i = 0; i < doc.textFrames.length; i++) {
    var frame = doc.textFrames[i];
    var text = String(frame.contents);
    if (replacements.hasOwnProperty(text)) {
      frame.contents = replacements[text];
    }
  }
}

function outlineAllText(doc) {
  // Walk backwards because createOutline removes/replaces text frames.
  for (var i = doc.textFrames.length - 1; i >= 0; i--) {
    try {
      doc.textFrames[i].createOutline();
    } catch (e) {}
  }
}

function savePdf(doc, outputPath) {
  var file = new File(outputPath);
  var options = new PDFSaveOptions();
  options.preserveEditability = false;
  options.compatibility = PDFCompatibility.ACROBAT6;
  options.generateThumbnails = false;
  options.optimization = true;
  doc.saveAs(file, options);
}

if (app.documents.length === 0) {
  alert("명함 AI 템플릿을 먼저 Illustrator에서 열어주세요.");
} else {
  var doc = app.activeDocument;
  var email = deepfineEmail(DATA.emailLocal);

  replaceTextFrames(doc, {
    "김용민": DATA.name,
    "Yong min Kim": DATA.englishName,
    "수석연구원 / Product Owner": DATA.title,
    "Product Owner": DATA.title,
    "Service Team": DATA.team,
    "010 4753 0865": DATA.phone,
    "yongmin@deepfine.com": email,
    "070 4633 2489": DATA.extension
  });

  outlineAllText(doc);
  savePdf(doc, DATA.outputPdf);
  alert("아웃라인 PDF 저장 완료: " + DATA.outputPdf);
}
