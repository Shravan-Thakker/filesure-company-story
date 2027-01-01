# FileSure company story

Phase one contains a data library and a blank React entry point. Use Node 22.19 and npm ci, then npm test, npm run typecheck and npm run build. The build compiles the React shell. Vitest exercises the library directly.

```ts
import input from "./filings.json"
import { analyze, hypotheticalCrores } from "./src"

const report = analyze(input)
const scenario = hypotheticalCrores(report.years, "S1239")
```

The source describes a fictional company. Pass a parsed object with a filings array. Treat original records as immutable because evidence references the input. Source indexes are zero-based. An invalid envelope uses index -1. Absent IDs produce no invented identifier.

- Validation accepts the observed forms and fields only. Text fields are limited to 4096 characters. Unknown units, fractional paise and amounts outside safe integer paise are excluded. Decimal scaling operates on already parsed numbers, so precision lost during JSON parsing cannot be recovered.
- Duplicate comparison includes the original unit and all validated fields after date normalization. Unique ID counts include identified invalid rows. Conflicting valid records remain in finding evidence only.
- Events use filing dates with source order for ties. Annual rows span the earliest through latest accepted account FY. Only a unique Revised note resolves multiple filings. An annual return alone supplies no financial amounts.
- Amounts are INR. Percentages use unrounded numeric ratios. Null means unavailable. A gap prevents YoY comparison. Profit transitions use loss, break-even and profit categories.
- Extreme changes in absolute revenue or profit trigger review at a 90% decline or tenfold increase. Scenario rows retain the original selected filing as evidence. Use the scenario's annual fields for hypothetical amounts and ratios.
- Loan comparisons use exact lender and amount only to identify candidates. Filing dates do not prove transaction dates. Shareholder counts appear only in three annual returns. Avoid carrying them forward or inferring who received shares.

For raw JSON text use analyzeJson(text). Syntax errors return invalid-json, while valid JSON with an invalid envelope returns invalid-input.
