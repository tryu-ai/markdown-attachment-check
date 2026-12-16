# Can I bring back just the missing bookmarks?

## Scope

Test a desktop Firefox import and export using fresh, isolated profiles with synthetic HTTP and HTTPS bookmarks. All hosts end in reserved example domains. Run the test twice. Keep downloads offline and the input under our control. Never use a personal browser profile. The earlier smoke test used five links including duplicates and Unicode. It confirmed an encoded-path rewrite and retained duplicate URLs.

## Outcomes set before running this suite

1. A clean round trip. Preserve URL multiplicity. Record textual URL changes separately from standard URL serialization. Report title and folder changes separately.
2. Same count, different list. Replace selected entries with unrelated ones. Separately keep an address in a second folder and remove the first copy. Test fragment loss, query changes and a folder move. The address check should catch missing occurrences even when total count is unchanged.
3. Run a blind second import in a new synthetic combined input. Show the number of excess occurrences. Do not equate combined-input results with a particular browser's duplicate handling across separate manual imports.
4. Replace that full second pass with only the proposed repair. The original HTTP(S) multiset must be covered with no new excess occurrences. Existing extra destinations must remain untouched.
5. Repeat with folder-only moves and page title changes. Generate no additions for those. Strictly flag unsupported records on either side. Exclude credentials, non-web links and active content from output. Never fetch a destination.

Record matched, missing, extra and changed details separately. Use integer counts and the same data on each paired run. Report failed or limited imports. Do not publish browser-generated identifiers, timestamps, profiles or raw browser state. A fixture only tests the stated format boundaries. The trial covers neither Arc account access nor Chrome import behavior.
