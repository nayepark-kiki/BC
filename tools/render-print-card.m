#import <Foundation/Foundation.h>
#import <CoreGraphics/CoreGraphics.h>
#import <CoreText/CoreText.h>

static NSString *StringValue(NSDictionary *data, NSString *key) {
  id value = data[key];
  if (!value || value == [NSNull null]) return @"";
  return [[NSString stringWithFormat:@"%@", value] stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
}

static NSString *EmailWithDomain(NSDictionary *data) {
  NSString *emailLocal = StringValue(data, @"emailLocal");
  if ([emailLocal containsString:@"@"]) return emailLocal;
  return [emailLocal length] ? [emailLocal stringByAppendingString:@"@deepfine.com"] : @"";
}

static void FillRect(CGContextRef ctx, CGFloat x, CGFloat top, CGFloat w, CGFloat h, CGFloat pageHeight) {
  CGContextSetFillColorWithColor(ctx, CGColorCreateGenericRGB(1, 1, 1, 1));
  CGContextFillRect(ctx, CGRectMake(x, pageHeight - top - h, w, h));
}

static void AddOutlinedText(CGContextRef ctx, NSString *text, NSString *fontName, CGFloat size, CGFloat x, CGFloat top, CGFloat r, CGFloat g, CGFloat b, CGFloat pageHeight) {
  if (![text length]) return;

  CTFontRef font = CTFontCreateWithName((__bridge CFStringRef)fontName, size, NULL);
  NSDictionary *attrs = @{ (__bridge id)kCTFontAttributeName: (__bridge id)font };
  NSAttributedString *attr = [[NSAttributedString alloc] initWithString:text attributes:attrs];
  CTLineRef line = CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)attr);
  CFArrayRef runs = CTLineGetGlyphRuns(line);

  CGContextSaveGState(ctx);
  CGContextSetFillColorWithColor(ctx, CGColorCreateGenericRGB(r, g, b, 1));
  CGFloat baseline = pageHeight - top - size;

  for (CFIndex runIndex = 0; runIndex < CFArrayGetCount(runs); runIndex++) {
    CTRunRef run = (CTRunRef)CFArrayGetValueAtIndex(runs, runIndex);
    NSDictionary *runAttrs = (__bridge NSDictionary *)CTRunGetAttributes(run);
    CTFontRef runFont = (__bridge CTFontRef)runAttrs[(__bridge id)kCTFontAttributeName];
    CFIndex glyphCount = CTRunGetGlyphCount(run);
    CGGlyph glyphs[glyphCount];
    CGPoint positions[glyphCount];
    CTRunGetGlyphs(run, CFRangeMake(0, 0), glyphs);
    CTRunGetPositions(run, CFRangeMake(0, 0), positions);

    for (CFIndex i = 0; i < glyphCount; i++) {
      CGPathRef glyphPath = CTFontCreatePathForGlyph(runFont, glyphs[i], NULL);
      if (!glyphPath) continue;
      CGContextSaveGState(ctx);
      CGContextTranslateCTM(ctx, x + positions[i].x, baseline + positions[i].y);
      CGContextAddPath(ctx, glyphPath);
      CGContextFillPath(ctx);
      CGContextRestoreGState(ctx);
      CGPathRelease(glyphPath);
    }
  }

  CGContextRestoreGState(ctx);
  CFRelease(line);
  CFRelease(font);
}

static void DrawCard(CGContextRef ctx, NSDictionary *data, CGFloat pageHeight) {
  NSString *name = StringValue(data, @"name");
  NSString *englishName = StringValue(data, @"englishName");
  NSString *title = StringValue(data, @"title");
  NSString *team = StringValue(data, @"team");
  NSString *phone = StringValue(data, @"phone");
  NSString *email = EmailWithDomain(data);
  NSString *extension = StringValue(data, @"extension");

  NSString *titleLine = title;
  NSString *teamLine = team;

  CGFloat navyR = 0.16, navyG = 0.16, navyB = 0.32;
  CGFloat grayR = 0.55, grayG = 0.56, grayB = 0.60;
  CGFloat darkR = 0.22, darkG = 0.22, darkB = 0.22;
  CGFloat lowerRowOffset = 344.0;

  // Top-left contact-only proof card.
  FillRect(ctx, 196, 196, 115, 24, pageHeight);
  FillRect(ctx, 196, 231, 86, 10, pageHeight);
  AddOutlinedText(ctx, phone, @"SFCompact-Regular", 6.6, 198.4, 199.1, darkR, darkG, darkB, pageHeight);
  AddOutlinedText(ctx, email, @"SFCompact-Regular", 6.6, 198.4, 209.0, darkR, darkG, darkB, pageHeight);
  AddOutlinedText(ctx, extension, @"SFCompact-Regular", 6.6, 198.4, 234.2, darkR, darkG, darkB, pageHeight);

  // Main front card in the lower row.
  FillRect(ctx, 178, 126 + lowerRowOffset, 132, 60, pageHeight);
  FillRect(ctx, 196, 196 + lowerRowOffset, 115, 24, pageHeight);
  FillRect(ctx, 196, 231 + lowerRowOffset, 86, 10, pageHeight);

  AddOutlinedText(ctx, name, @"AppleSDGothicNeo-Bold", 14.0, 181.2, 127.6 + lowerRowOffset, navyR, navyG, navyB, pageHeight);
  AddOutlinedText(ctx, englishName, @"SFCompact-Regular", 8.0, 181.2, 143.6 + lowerRowOffset, grayR, grayG, grayB, pageHeight);
  AddOutlinedText(ctx, titleLine, @"AppleSDGothicNeo-Bold", 6.6, 181.3, 158.2 + lowerRowOffset, darkR, darkG, darkB, pageHeight);
  AddOutlinedText(ctx, teamLine, @"SFCompact-Semibold", 6.6, 181.5, 169.6 + lowerRowOffset, darkR, darkG, darkB, pageHeight);
  AddOutlinedText(ctx, phone, @"SFCompact-Regular", 6.6, 198.4, 199.1 + lowerRowOffset, darkR, darkG, darkB, pageHeight);
  AddOutlinedText(ctx, email, @"SFCompact-Regular", 6.6, 198.4, 209.0 + lowerRowOffset, darkR, darkG, darkB, pageHeight);
  AddOutlinedText(ctx, extension, @"SFCompact-Regular", 6.6, 198.4, 234.2 + lowerRowOffset, darkR, darkG, darkB, pageHeight);
}

int main(int argc, const char * argv[]) {
  @autoreleasepool {
    if (argc != 4) {
      fprintf(stderr, "usage: render-print-card template.pdf output.pdf employee.json\n");
      return 64;
    }

    NSString *templatePath = [NSString stringWithUTF8String:argv[1]];
    NSString *outputPath = [NSString stringWithUTF8String:argv[2]];
    NSString *jsonPath = [NSString stringWithUTF8String:argv[3]];

    NSData *jsonData = [NSData dataWithContentsOfFile:jsonPath];
    NSDictionary *data = [NSJSONSerialization JSONObjectWithData:jsonData options:0 error:nil];
    if (![data isKindOfClass:[NSDictionary class]]) {
      fprintf(stderr, "invalid employee json\n");
      return 65;
    }

    NSURL *templateURL = [NSURL fileURLWithPath:templatePath];
    CGPDFDocumentRef doc = CGPDFDocumentCreateWithURL((__bridge CFURLRef)templateURL);
    if (!doc || CGPDFDocumentGetNumberOfPages(doc) < 1) {
      fprintf(stderr, "failed to open template pdf\n");
      return 66;
    }

    CGPDFPageRef page = CGPDFDocumentGetPage(doc, 1);
    CGRect mediaBox = CGPDFPageGetBoxRect(page, kCGPDFMediaBox);
    NSURL *outputURL = [NSURL fileURLWithPath:outputPath];
    CGContextRef ctx = CGPDFContextCreateWithURL((__bridge CFURLRef)outputURL, &mediaBox, NULL);
    if (!ctx) {
      fprintf(stderr, "failed to create output pdf\n");
      return 67;
    }

    CGContextBeginPage(ctx, &mediaBox);
    CGContextSaveGState(ctx);
    CGContextTranslateCTM(ctx, mediaBox.origin.x, mediaBox.origin.y);
    CGContextDrawPDFPage(ctx, page);
    CGContextRestoreGState(ctx);
    DrawCard(ctx, data, mediaBox.size.height);
    CGContextEndPage(ctx);

    CGContextRelease(ctx);
    CGPDFDocumentRelease(doc);
  }
  return 0;
}
