import Foundation
import PDFKit

let args = CommandLine.arguments
guard args.count >= 4 else { exit(1) }
let result = PDFDocument()
for item in args.dropFirst(2) {
    guard let doc = PDFDocument(url: URL(fileURLWithPath: item)) else { exit(2) }
    for i in 0..<doc.pageCount {
        guard let page = doc.page(at: i) else { exit(3) }
        result.insert(page, at: result.pageCount)
    }
}
let destination = URL(fileURLWithPath: args[1])
if FileManager.default.fileExists(atPath: destination.path) { exit(4) }
if !result.write(to: destination) { exit(5) }
