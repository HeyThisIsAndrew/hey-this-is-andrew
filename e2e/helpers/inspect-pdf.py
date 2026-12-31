"""Linux equivalent of the PDFKit inspector. Requires PyMuPDF 1.26.6."""
import json
import sys

import pymupdf

filename, minimum = sys.argv[1:]
pages, links, text, runs = [], [], [], []
with pymupdf.open(filename) as doc:
    for page in doc:
        pages.append({"widthPt": page.rect.width, "heightPt": page.rect.height})
        links.extend(link["uri"] for link in page.get_links() if link.get("uri"))
        text.append(page.get_text())
        blocks = page.get_text("dict", flags=pymupdf.TEXTFLAGS_DICT & ~pymupdf.TEXT_PRESERVE_IMAGES)["blocks"]
        for block in blocks:
            for line in block.get("lines", []):
                for span in line["spans"]:
                    if span["text"].strip():
                        runs.append(dict(text=span["text"], font=span["font"], sizePt=span["size"]))

sizes = [run["sizePt"] for run in runs]
print(json.dumps(dict(filePath=filename, pageCount=len(pages), pages=pages, links=links,
                      text="\n".join(text), kitFonts=sorted({r["font"] for r in runs}),
                      minFontSizePt=min(sizes), maxFontSizePt=max(sizes),
                      undersizedRuns=[r for r in runs if r["sizePt"] < float(minimum)])))
