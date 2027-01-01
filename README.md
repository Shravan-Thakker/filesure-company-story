# FileSure — Company Lens

Company Lens turns a company's JSON filings into a financial history with traceable evidence. It helps business owners, chartered accountants and lawyers answer three questions. How did the company change? Which figures can be compared? Which records need a closer look?

The sample company and all its figures are fictional. The original [filings.json](filings.json) is bundled with the app. Uploaded files are processed in the browser and discarded on reset or reload.

## Explore the report

- **Overview** shows a generated summary, financial trends, corporate milestones and indicators with their denominators. Amber points identify both endpoints of flagged comparisons.
- **Financials** charts revenue, profit and margin. The historical table displays amounts in ₹ lakh and links to the selected accounts.
- **Company Journey** orders events by filing date and identifies the financial year separately.
- **Data Quality** explains each finding with its severity, evidence and handling decision. The navigation badge counts only findings needing review.
- **Filings** supports search and filters by form, financial year and treatment. Select an ID to inspect the original parsed record, including superseded and excluded versions.

## Run locally

The verified environment used Node.js 22.19.0 and npm 11.6.1. From the repository root run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Select **Upload JSON** to analyze a different company or **Reset to sample** to return to the fixture. No backend, account or environment variables are required.

### Input contract

Supply a JSON object with a `filings` array. The optional `company` field names the report. Each filing needs a nonblank ID, a supported form, a filing date and the fields for that form. The [Zod schemas](src/validation.ts) define the accepted fields. For example,

```json
{
  "company": "Example Ltd",
  "filings": [
    {
      "id": "A1",
      "form": "Accounts",
      "filed": "2025-09-12",
      "financial_year": "2024-25",
      "unit": "lakhs",
      "revenue": 25,
      "profit": -2
    }
  ]
}
```

Other supported forms cover incorporation, share allotment, annual returns, director appointments and departures, and loan registration and repayment. The app accepts one company per file and limits uploads to 20 MiB.

## Architecture and processing flow

React and strict TypeScript provide the UI. Vite builds static assets. Tailwind CSS, local Inter fonts and Lucide provide styling and icons. The financials section loads Recharts on demand.

1. [The application](src/main.tsx) loads the sample or hands a local file to a [Web Worker](src/ui/upload.worker.ts). Both paths use the same [presentation model](src/ui/model.ts) and [analysis library](src/index.ts).
2. Zod validates the envelope and each record independently. Date parsing and Decimal.js monetary scaling precede [deduplication](src/deduplication.ts). Original row indexes preserve provenance.
3. [Annual analysis](src/financial.ts) selects accounts, inserts internal gaps and computes ratios. [Anomaly detection](src/anomalies.ts) records the sources, original values, severity, explanation and decision for each finding.
4. [Story generation](src/story.ts) and the [summary](src/ui/summary.ts) derive milestones and highlights. The five views share the reported data. A hypothetical calculation produces a separate series inside the inspector.

## Data quality decisions

The sample has **19 rows, 18 distinct IDs and 8 usable account years** across 9 financial years. Its 9 findings comprise 5 needing review, 2 resolved processing decisions and 2 observations. Routine normalization does not add findings.

| Concern | Decision |
| --- | --- |
| Mixed date formats | Parse only YYYY-MM-DD and DD/MM/YYYY. Reject impossible dates. |
| Duplicate IDs | S1081 appears twice with equivalent dates. Count it once. Quarantine conflicting valid versions. A malformed duplicate is flagged and a valid sibling can survive. |
| Mixed monetary units | Convert rupees, lakhs and crores to INR using factors of 1, 100,000 and 10,000,000. Reject unknown units, non-finite amounts, fractional paise and unsafe paise values. |
| Missing accounts | FY 2020-21 remains null. Leave a chart gap and suppress FY 2021-22 YoY growth. Annual returns cannot supply missing financial amounts. |
| Account revisions | S1171 explicitly revises S1166. Retain both and use only S1171. Withhold competing accounts without one clear revision. |
| Loan evidence | S1190 was filed before S1102. Flag both chronology and uncertain identity. A matching lender and amount cannot prove settlement. |
| Unusual movements | Flag the decline into FY 2023-24 and rebound into FY 2024-25. The rule examines absolute revenue and profit independently for a fall of at least 90% or a rise of at least tenfold. |
| Two time axes | Events follow filing dates with input order for ties. Metrics follow financial years. Same-day director changes have no inferred sequence. |
| Ratios and losses | Margin equals profit divided by revenue times 100. Revenue YoY equals the current-to-prior ratio minus one, times 100. Require adjacent years and a nonzero denominator. Preserve losses and describe transitions through loss, break-even and profit. |
| Invalid input | Malformed JSON or an invalid envelope leaves the active report intact. Empty arrays show an empty state. Unsupported forms, unknown fields and incomplete records are excluded individually and retained for inspection. |

### Reported and hypothetical amounts

S1239 reports FY 2023-24 values in lakhs. The inspector can test the same numbers as crores. Both rows below use ₹ lakh for comparison.

| Interpretation | Revenue | Profit |
| --- | ---: | ---: |
| Reported, used by default | 8.91 | 0.77 |
| Hypothetical crore unit | 891.00 | 77.00 |

The scenario recalculates related ratios separately and resets when leaving the inspector. The source cannot establish a unit error. Compact amounts in the overview are rounded for display. The source drawer preserves the reported numbers and units.

## Verification

Run the following from the repository root. The browser suite requires installed Google Chrome and a free local port 4174. Playwright builds the application and serves the production preview automatically.

| Command | Observed result during release preparation |
| --- | --- |
| `npm ci` | Clean install succeeded. npm reported zero known vulnerabilities. |
| `npm test` | 48 Vitest tests passed across 4 files. |
| `npm run typecheck` | Passed with no TypeScript diagnostics. |
| `npm run build` | Vite produced the static site in `dist/`. |
| `npm run browser` | 5 Playwright tests passed in headless Chrome. |

The tests cover alternative names, IDs and financial years, reversed rows, malformed uploads, duplicates, revisions, zero and missing starting revenue, losses and a 50,001-row browser upload. Browser checks include 375, 768 and 1440 pixel widths, chart coordinates and gaps, scenario isolation, source filters, keyboard focus restoration and desktop axe checks. Screenshots are generated under `test-results/`.

## Deploy on Vercel

1. Import the GitHub repository and choose the `main` branch with the repository root as the project directory.
2. Select the **Vite** preset and Node.js 22.x. Use `npm ci` for installation, `npm run build` for the build and `dist` for output.
3. Leave environment variables empty. Serve the site at the domain root. Navigation uses in-page state, so no route rewrites or server functions are necessary.
4. Before promoting a preview, verify the sample, lazy-loaded financial charts, local JSON upload and reset. Never replace the bundled fictional fixture with confidential filings.

## Limitations

- The schema is strict. New forms and additional fields require explicit support. Text fields in filing schemas are capped at 4,096 characters.
- Analysis spans the earliest through latest accepted accounts. Missing periods outside that span cannot be inferred. Shareholder counts apply only to observed annual returns.
- JSON parsing can lose numeric precision before decimal scaling. Files and processed records reside in memory. The upload size cap does not guarantee a particular processing time.
- Review thresholds are heuristics. The report cannot establish transaction dates, causes, settlement or investment suitability.
- Browser verification covered Chrome. Automated accessibility checks do not replace manual assistive technology testing. The production build was verified locally without a live Vercel deployment.

The `ai-chats/` directory is reserved for manually exported conversations. Review any exports for private information before committing them.
