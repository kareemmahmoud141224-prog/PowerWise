# PowerWise

Smart Energy Consumption and Forecasting System — CSE251

[Live application](https://powerwise-cse251.cometcaramel.chatgpt.site/) · [Interactive prototype](https://powerwise-cse251.cometcaramel.chatgpt.site/prototype)
New Alamein electricity monitoring and monthly demand forecasting for CSE251.

## Team
- Ali Sami — electricity and weather imports
- Kareem Mahmoud Shehata — forecasting and evaluation
- Mohamed Hany — consumption analysis
- Ziad Mahmoud — scenarios
- Shahd Mohamed — alerts and recommendations
- Mohamed Waly — accounts and reports

## Run
Install Node.js 24. Run npm start in this folder. Open http://127.0.0.1:3000 or http://127.0.0.1:3000/prototype for a separate interactive copy. No external packages are needed. Run npm test for the model and SQLite tests.

Choose Manager, Analyst or Admin at sign-in. Each browser has its own demo workspace and each role uses the same data within that workspace. The admin can create additional test users. Demo accounts are public. Use test credentials and synthetic data only. A login lasts one hour and the workspace cookie lasts seven days after the last request. Local storage uses powerwise.sqlite. Hosted storage uses Cloudflare D1.

## Data
Import UTF-8 CSV as Analyst. Electricity uses id,site,month,kwh with YYYY-MM dates. Weather uses date,temp,humidity,rain with YYYY-MM-DD dates, Celsius, percent and mm. The six-column Open-Meteo daily export is also accepted. Use Replace for a fresh series. Review rejected rows before relying on the data. Keep real data offline.

Forecasting fits average daily consumption against mean temperature using at least four earlier months. Each target needs complete daily weather. Supply future weather estimates for future forecasts. Historical tests use observed weather and hold out up to three final months. MAE is in kWh. Weekend multipliers are assumptions.

## Demo
1. As Analyst inspect Imports, Weather, Accuracy and Scenarios. Try a heatwave of 3 degrees.
2. As Manager open Dashboard, forecast October to December 2025, check Trends, save a 100 kWh threshold, expand an alert, review Recommendations and download Reports.
3. As Admin open Database, note accounts, create a test account under Users and reopen Database. Change the role and disable the account. Verify that login fails.
4. Show server.js for imports, prediction, role checks and SQL writes. Show local.mjs for SQLite. For an independent database view run node db.mjs while the app is running.

## Accounts

The public sandbox offers manager@powerwise.test, analyst@powerwise.test and admin@powerwise.test. Each uses the demo password Power2025. The buttons on the login screen select these roles. These accounts are for evaluation only. Do not reuse a real password. Added accounts are scoped to one browser workspace.

## Explore

![Manager overview](pwDashboard.jpg)

Use Filters to compare a selection of sites over a month range. Click a heatmap cell to select a record and inspect its weather. Select City and use Play, Rotate, Top view and Day. The model uses projected 3D geometry with simulated positions. The Map view uses only supplied coordinates. An analyst can add CSV columns id,lat,lon. Check the coordinates before importing.

![Illustrative district](pwAfter.jpg)

Ctrl+K searches pages and records. Ask PowerWise uses deterministic calculations. Its answers cover all workspace records. Use Print / PDF to save reports through the browser. The monthly report covers the selected record. Other reports cover all sites in the chosen period.

## Implementation

- index.html and theme.css render the responsive single-page interface. locale.js provides an Arabic interface and direction controls.
- workspace.js controls filtering, search, report tables and alert history. atlas.js projects the city and plots user coordinates.
- files.js reads CSV and simple XLSX tables using browser APIs and creates Excel files. For a wide sheet, choose the year before upload. The supported wide layout has the site in column C and January through December in D to O. Other layouts can be mapped using a simple table on the first sheet. Use CSV for keyed updates.
- server.js contains the request handler, role checks, import validation, model, activity log and SQL operations. local.mjs adapts the Worker database calls to Node SQLite.
- Browser requests use POST /api. The prototype uses POST /prototype/api. Optimistic version checks protect concurrent writes. Each database row stores one workspace and its bounded activity history.

## Hosting

Run node compile.mjs to generate worker/index.js. Deploy that ES module to a Workers-compatible runtime with a D1 database binding named DB. The table is initialized on the first API request. Serve the app and API on the same HTTPS origin. The module contains both the app and prototype. Local development uses npm start. Static hosting alone cannot serve the API.

## Test and limits

Run npm test with Node 24 from the repository root. The command builds the worker, runs the SQLite integration suite and launches the feature tests. No sample files are required. For optional local testing with 55 records and daily weather, use node api.mjs PATH_TO_PRIVATE_FOLDER containing electricity.csv and weather.csv. Never commit that folder.

Historical weather requests go directly to Open-Meteo after you provide dates and coordinates. Availability depends on the network. Data source [Open-Meteo](https://open-meteo.com/). Import a weather CSV when offline.

This course demo does not provide organization-wide identity, production tenant isolation or a verified municipal map. Browser-local workspaces with public demo roles must not be used for sensitive data. Arabic localization covers the primary views. Some technical labels and messages remain in English.


## Hosting
Use Node 24 and run npm run build. Only dist/ goes to the static host. Vercel forwards the two API routes to the existing PowerWise Worker and D1 database. Keep that service active. A new hostname starts a separate browser workspace. Check both / and /prototype after deployment. Use synthetic data only.
