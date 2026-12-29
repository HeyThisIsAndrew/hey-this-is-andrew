import Foundation
import PDFKit
import AppKit

struct PageBox: Codable {
    let widthPt: Double
    let heightPt: Double
}

struct UndersizedRun: Codable {
    let text: String
    let font: String
    let sizePt: Double
}

struct PdfReport: Codable {
    let filePath: String
    let pageCount: Int
    let pages: [PageBox]
    let kitFonts: [String]
    let minFontSizePt: Double
    let maxFontSizePt: Double
    let undersizedRuns: [UndersizedRun]
    let links: [String]
    let text: String
}

let args = CommandLine.arguments
guard args.count >= 2 else {
    fputs("Usage: inspect-pdf.swift <pdf-path> [min-font-pt]\n", stderr)
    exit(2)
}

let filePath = args[1]
let minAllowedPt = args.count >= 3 ? (Double(args[2]) ?? 7.45) : 7.45
let url = URL(fileURLWithPath: filePath)

guard let doc = PDFDocument(url: url) else {
    fputs("Failed to open PDF: \(filePath)\n", stderr)
    exit(1)
}

var pages: [PageBox] = []
var fontSet = Set<String>()
var minSize = Double.greatestFiniteMagnitude
var maxSize = 0.0
var undersized: [UndersizedRun] = []
var links: [String] = []
var fullTextParts: [String] = []

for i in 0..<doc.pageCount {
    guard let page = doc.page(at: i) else { continue }
    let box = page.bounds(for: .mediaBox)
    pages.append(PageBox(widthPt: Double(box.width), heightPt: Double(box.height)))

    if let str = page.string {
        fullTextParts.append(str)
    }

    for ann in page.annotations {
        if let action = ann.action as? PDFActionURL, let linkUrl = action.url {
            links.append(linkUrl.absoluteString)
        } else if let linkUrl = ann.url {
            links.append(linkUrl.absoluteString)
        }
    }

    if let attr = page.attributedString {
        let fullStr = attr.string as NSString
        attr.enumerateAttribute(.font, in: NSRange(location: 0, length: attr.length)) { val, range, _ in
            guard let font = val as? NSFont else { return }
            let snippet = fullStr.substring(with: range)
                .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
                .trimmingCharacters(in: .whitespacesAndNewlines)
            if snippet.isEmpty { return }
            let pt = Double(font.pointSize)
            fontSet.insert(font.fontName)
            if pt < minSize { minSize = pt }
            if pt > maxSize { maxSize = pt }
            if pt < minAllowedPt {
                undersized.append(UndersizedRun(text: String(snippet.prefix(80)), font: font.fontName, sizePt: (pt * 100).rounded() / 100))
            }
        }
    }
}

if minSize == Double.greatestFiniteMagnitude {
    minSize = 0
}

let report = PdfReport(
    filePath: filePath,
    pageCount: doc.pageCount,
    pages: pages,
    kitFonts: Array(fontSet).sorted(),
    minFontSizePt: (minSize * 100).rounded() / 100,
    maxFontSizePt: (maxSize * 100).rounded() / 100,
    undersizedRuns: undersized,
    links: links,
    text: fullTextParts.joined(separator: "\n")
)

let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
let data = try encoder.encode(report)
FileHandle.standardOutput.write(data)
FileHandle.standardOutput.write(Data("\n".utf8))
