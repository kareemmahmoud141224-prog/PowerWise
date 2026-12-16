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
