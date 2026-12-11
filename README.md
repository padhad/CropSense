# CropSense

## Smart Farming & Crop Condition Intelligence

CropSense is a browser-based agricultural analytics dashboard that combines historical daily climate observations from NASA POWER with hourly weather and soil moisture forecasts from Open-Meteo.

## Dashboard Preview

Add a screenshot of the deployed dashboard here after a successful local or Vercel preview.

## Main Dashboard Question

"How do rainfall, temperature, solar radiation, and root-zone soil moisture change, and what do these conditions suggest about upcoming crop water needs?"

CropSense is an informational decision-support dashboard. It does not diagnose crop health or guarantee safe planting conditions.

## Target Audience

- Small-scale rice and corn farmers
- Agricultural students
- Agricultural researchers
- Local farming communities
- People interested in agricultural weather monitoring

## Project Objectives

- Compare historical rainfall and temperature patterns.
- Explore forecast soil moisture at different depths.
- Compare incoming rainfall with reference evapotranspiration.
- Show historical solar energy availability.
- Provide a responsive, accessible dashboard that uses real public API data.
- Explain the limits of weather and soil moisture forecasts.

## Key Features

- Live NASA POWER and Open-Meteo API integration.
- Location selector for Ipil, Davao City, and Cagayan de Oro City.
- 7-, 14-, and 30-day historical ranges.
- 24-hour, 48-hour, and 7-day forecast ranges.
- Five API-derived summary metrics.
- Four responsive Chart.js visualizations.
- Data-derived insight cards.
- Loading, error, and empty-chart states.
- Light and dark themes.
- Responsive mobile navigation.
- Theme, location, and range preferences stored with LocalStorage.
- No API keys or backend required.

## Technologies Used

- HTML5
- CSS3
- Vanilla JavaScript
- Chart.js 4
- Fetch API
- Promise.all()
- NASA POWER Daily API
- Open-Meteo Weather Forecast API
- LocalStorage

## API 1 - NASA POWER

NASA POWER supplies historical daily agricultural climate observations.

Requested parameters:

- `T2M` - daily mean temperature
- `PRECTOTCORR` - corrected daily precipitation
- `RH2M` - daily relative humidity
- `ALLSKY_SFC_SW_DWN` - daily surface solar radiation

Example Ipil request:

`https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN&community=AG&longitude=122.59&latitude=7.78&start=20261111&end=20261210&format=JSON`

The application builds this URL dynamically using the selected location and historical range. NASA POWER's `-999` fill values are removed before calculations.

## API 2 - Open-Meteo

Open-Meteo supplies hourly weather and modeled soil moisture forecasts.

Requested variables:

- `temperature_2m`
- `precipitation`
- `et0_fao_evapotranspiration`
- `soil_moisture_0_to_10cm`
- `soil_moisture_10_to_40cm`
- `soil_moisture_40_to_100cm`

Example Ipil request:

`https://api.open-meteo.com/v1/forecast?latitude=7.78&longitude=122.59&hourly=temperature_2m,precipitation,et0_fao_evapotranspiration,soil_moisture_0_to_10cm,soil_moisture_10_to_40cm,soil_moisture_40_to_100cm&timezone=Asia%2FManila&forecast_days=7`

The application builds this URL dynamically using the selected location and forecast range.

## Dashboard Charts and Reasons

### 1. Historical Rainfall & Temperature Trends

- NASA POWER daily data
- Combined bar and line chart
- Rainfall is shown in mm/day.
- Temperature is shown in °C.
- Separate y-axes allow the two units to be compared.

### 2. Root-Zone Soil Moisture Monitor

- Open-Meteo hourly forecast data
- Multi-line chart
- Surface, middle root-zone, and deep soil moisture are shown.
- Volumetric values from m³/m³ are multiplied by 100 to produce percentages.

### 3. Rainfall vs. Reference Evapotranspiration

- Open-Meteo hourly forecast data
- Grouped bar chart
- Hourly precipitation and reference ET0 are aggregated by local calendar day.
- The chart is a reference water-balance indicator, not actual crop water consumption.

### 4. Solar Energy Availability

- NASA POWER daily data
- Area chart
- NASA surface solar radiation is converted from MJ/m²/day to kWh/m²/day by dividing by 3.6.

## Data Transformation

CropSense performs these transformations:

1. Converts NASA `YYYYMMDD` keys into readable dates.
2. Removes NASA `-999` missing-value codes.
3. Converts soil moisture from m³/m³ to percentages.
4. Groups hourly precipitation by local calendar day.
5. Aggregates hourly reference ET0 by day.
6. Calculates daily rainfall minus reference ET0 as an exploratory indicator.
7. Converts NASA solar radiation to kWh/m²/day.
8. Calculates averages and totals only from valid values.
9. Keeps chart labels and dataset lengths aligned.
10. Never substitutes fabricated values for missing API data.

## Interactivity

- Change location to update both API requests and all dashboard components.
- Change historical range to retrieve a different NASA POWER date period.
- Change forecast range to filter hourly Open-Meteo data.
- Use Refresh to retrieve current API responses.
- Toggle dark and light themes.
- Use sidebar navigation to move between dashboard sections.
- Use the mobile menu on smaller screens.

## Supported Locations

| Location | Latitude | Longitude |
| --- | ---: | ---: |
| Ipil, Zamboanga Sibugay | 7.78 | 122.59 |
| Davao City | 7.1907 | 125.4553 |
| Cagayan de Oro City | 8.4542 | 124.6319 |

## Installation

No package installation or backend setup is required.

1. Download or clone this project.
2. Keep `index.html`, `style.css`, `script.js`, and `README.md` in the same folder.
3. Ensure internet access is available for the public APIs and Chart.js CDN.

## Running Locally

Use VS Code Live Server, or run a simple static server:

```powershell
cd C:\path\to\CropSense
python -m http.server 8000
```

Then open:

`http://localhost:8000`

For testing:

- Select each location and confirm both API requests update.
- Change the historical range and confirm chart dates change.
- Change the forecast range and confirm hourly and daily chart lengths change.
- Refresh the dashboard and confirm the updated timestamp changes.
- Toggle the theme and confirm chart colors update.
- Test the mobile menu at a narrow browser width.
- Open the browser console and confirm no serious JavaScript errors appear.

## GitHub Upload Instructions

1. Create a new public repository on GitHub.
2. In the CropSense folder, initialize Git:

```powershell
git init
git add .
git commit -m "Build CropSense dashboard"
```

3. Add the repository remote created on GitHub.
4. Push the main branch:

```powershell
git branch -M main
git remote add origin https://github.com/padhad/CropSense.git
git push -u origin main
```

Replace https://github.com/padhad/CropSense.git with the repository URL you created.

## Vercel Deployment Instructions

1. Import the GitHub repository in Vercel.
2. Choose the CropSense repository.
3. Use a static project with no framework preset.
4. Leave the build command empty.
5. Use the repository root as the output/root directory.
6. Deploy.

The application is static and does not require a serverless function or backend.

## Live Website Link

Live website: https://cropsense-liard.vercel.app

Do not add a deployment URL until the project has actually been deployed.

## Data Sources and Acknowledgments

- NASA POWER daily agricultural climate data: https://power.larc.nasa.gov/
- Open-Meteo weather and soil moisture forecasts: https://open-meteo.com/
- Chart.js: https://www.chartjs.org/

NASA POWER and Open-Meteo provide public data. Forecast values are modeled estimates and can change as weather models update. CropSense is intended for learning, research, and community exploration, not guaranteed agricultural decisions.
