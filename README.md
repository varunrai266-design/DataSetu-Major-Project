# DataSetu — Major Project

A browser-based enterprise and retail banking analytics application with CSV error detection, business dashboards, sales scenario simulation, controlled multilingual questions and a synthetic forecast experiment.

## Run locally

Install Python 3, then double-click `launch.cmd` on Windows or run:

```sh
python -m http.server 8000 --directory dist
```

Open http://localhost:8000. No API key or external database is required.

## Data errors

Choose **Data error detection** from the navigation. Upload your CSV or use the sample containing intentional errors. The app reports the CSV line, column, severity, type and explanation, displays an issue distribution chart and exports a CSV report. It flags duplicate identifiers, missing required data, invalid dates/amounts, column-count mismatches, invalid quantities/discounts and inconsistent date components in supported schemas. Generic CSVs support structural checks, blank-field and repeated-row warnings and impossible ISO calendar dates. Context-dependent warnings are not proof of error. Analysis is performed in the browser.

## Included files and data

- `dist/`: the complete web application and synthetic data.
- `scripts/`: deterministic synthetic data generation and optional local Python/Pandas analysis. Analysis requires pandas and numpy.
- `test*.mjs`: automated tests, runnable with Node.js. Use `run_tests.cmd` on Windows.
- `index.html`: GitHub Pages entry point forwarding to the web application.

The original customer-level CSVs are deliberately excluded. Both supplied files (6,000 retail and 20,000 banking records) were tested locally against implemented rules. No errors were detected by those rules. This does not establish the accuracy or provenance of the data. The intentionally corrupted synthetic sample has five faulty rows, all detected in tests.

The question interface uses fixed phrase templates. Browser speech support depends on the browser and may use an online speech service. Forecast output uses six held-out months of synthetic data; it is not a live prediction service.

## Publish on GitHub

Extract the project and upload the contents of the project folder to a repository. For a static GitHub Pages site, configure Pages to deploy from the main branch, root folder. Only the included synthetic data should be published. Keep original datasets and API secrets out of your repository.
