import Foundation
import PDFKit

let args = CommandLine.arguments
guard args.count == 3 else {exit(1)}
let folder = URL(fileURLWithPath: args[2], isDirectory: true)
for i in 0..<2 {
    guard let source = PDFDocument(url: URL(fileURLWithPath: args[1])),
          source.pageCount == 2, let page = source.page(at: i) else { exit(2) }
    let result = PDFDocument()
    result.insert(page, at: 0)
    if !result.write(to: folder.appendingPathComponent("\(i + 1).pdf")) { exit(3) }
}
