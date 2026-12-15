# One page, two files?

A [PDF.js issue](https://github.com/mozilla/pdf.js/issues/22774) describes document-level attachments being copied into each split output. A two-page smoke test also kept both entries in PDF.js 6.5.438. During setup we saw that three qpdf commands could disagree on this example. This is an exploratory comparison with known examples.

Keep the page bodies fixed. Create five cases with the [same two garden slips](samples.py). Split every case into two single-page outputs with the same recipe for each route. Inspect the results independently of the application that produced them. Record the output page count, text identity, raster match of the printable body at 72 dpi with annotations hidden, document name tree entries and file attachment annotations per page. Compare decoded file bytes to known payloads. Cross-check attachment reference counts with Poppler. A changed representation is allowed.

| Case | Document-level files | Page-level pins |
| --- | --- | --- |
| none | none | none |
| catalog | fern and poppy | none |
| page | none | each page pins its own |
| mixed | one batch note | each page pins its own |
| dual | fern and poppy | each page also pins the matching catalog entry |

The same payload referenced twice counts as two references and one distinct file content. Never infer intended recipients from PDF structure alone. If the goal is to send one note to each destination, check both unnecessary copies and missing notes. If a shared attachment belongs in every output, its presence can be intentional. These ten outputs per route describe five artificial examples with correlated inputs. They cannot estimate incident frequency.

Extra interactive fixtures test changed filenames, changed data with an unchanged filename, zero bytes and an associated-file reference outside the two inspected lists. Keep those out of the comparison.
