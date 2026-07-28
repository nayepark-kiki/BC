/*
  Opens the original business-card AI template, replaces only editable text
  fields, saves a new AI file, and opens it for manual review/outline work.
*/

var DATA_PATH = $.getenv("BC_CARD_DATA_PATH") || "/Users/eunjeelee/Desktop/2026/BC/generated/illustrator-card-data.json";

function readJson(path) {
  var file = new File(path);
  file.encoding = "UTF-8";
  if (!file.exists) throw new Error("Missing data file: " + path);
  file.open("r");
  var raw = file.read();
  file.close();
  return eval("(" + raw + ")");
}

function emailWithDomain(localPart) {
  if (!localPart) return "";
  return String(localPart).indexOf("@") >= 0 ? String(localPart) : String(localPart) + "@deepfine.com";
}

function replaceExact(doc, fromText, toText) {
  for (var i = 0; i < doc.textFrames.length; i++) {
    if (String(doc.textFrames[i].contents) === fromText) {
      doc.textFrames[i].contents = toText;
    }
  }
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
var doc = app.open(new File(data.templateAi));
var email = emailWithDomain(data.emailLocal);

replaceExact(doc, "김용민", data.name);
replaceExact(doc, "Yong min Kim ", data.englishName + " ");
replaceExact(doc, "수석연구원 / Product Owner", data.title);
replaceExact(doc, "Product Owner", data.title);
replaceExact(doc, "Service Team", data.team);
replaceExact(doc, "010 4753 0865", data.phone);
replaceExact(doc, "yongmin@deepfine.com", email);
replaceExact(doc, "070 4633 2489", data.extension);

saveAi(doc, data.outputAi);
doc.close(SaveOptions.DONOTSAVECHANGES);
app.open(new File(data.outputAi));
