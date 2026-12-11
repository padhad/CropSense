(function () {
    "use strict";

    const NASA_BASE_URL = "https://power.larc.nasa.gov/api/temporal/daily/point";
    const OPEN_METEO_BASE_URL = "https://api.open-meteo.com/v1/forecast";
    const NASA_PARAMETERS = ["T2M", "PRECTOTCORR", "RH2M", "ALLSKY_SFC_SW_DWN"];
    const OPEN_METEO_HOURLY_VARIABLES = [
        "temperature_2m",
        "precipitation",
        "et0_fao_evapotranspiration",
        "soil_moisture_0_to_10cm",
        "soil_moisture_10_to_40cm",
        "soil_moisture_40_to_100cm"
    ];

    const LOCATIONS = {
        ipil: {
            name: "Ipil, Zamboanga Sibugay",
            latitude: 7.78,
            longitude: 122.59
        },
        davao: {
            name: "Davao City",
            latitude: 7.1907,
            longitude: 125.4553
        },
        "cagayan-de-oro": {
            name: "Cagayan de Oro City",
            latitude: 8.4542,
            longitude: 124.6319
        }
    };

    const state = {
        locationKey: "ipil",
        historicalRange: 30,
        forecastRange: 168,
        theme: "dark",
        requestId: 0,
        abortController: null,
        data: null
    };

    const chartInstances = {};

    const elements = {
        locationSelect: document.getElementById("location-select"),
        historicalRangeSelect: document.getElementById("historical-range"),
        forecastRangeSelect: document.getElementById("forecast-range"),
        refreshButton: document.getElementById("refresh-button"),
        themeToggle: document.getElementById("theme-toggle"),
        menuButton: document.getElementById("menu-button"),
        sidebar: document.getElementById("sidebar"),
        main: document.getElementById("main-content"),
        loadingIndicator: document.getElementById("loading-indicator"),
        errorMessage: document.getElementById("error-message"),
        errorText: document.getElementById("error-text"),
        currentDate: document.getElementById("current-date"),
        lastUpdated: document.getElementById("last-updated"),
        selectedLocationLabel: document.getElementById("selected-location-label"),
        heroLocation: document.getElementById("hero-location"),
        heroForecastSummary: document.getElementById("hero-forecast-summary"),
        navLinks: Array.from(document.querySelectorAll(".nav-link")),
        metricValues: {
            averageTemperature: document.getElementById("average-temperature"),
            totalForecastRainfall: document.getElementById("total-rainfall"),
            averageSoilMoisture: document.getElementById("average-soil-moisture"),
            averageEt0: document.getElementById("average-et0"),
            averageHumidity: document.getElementById("average-humidity")
        },
        metricDescriptions: {
            averageTemperature: document.getElementById("average-temperature-description"),
            totalForecastRainfall: document.getElementById("total-rainfall-description"),
            averageSoilMoisture: document.getElementById("average-soil-moisture-description"),
            averageEt0: document.getElementById("average-et0-description"),
            averageHumidity: document.getElementById("average-humidity-description")
        },
        insights: {
            highestRainfall: document.getElementById("insight-highest-rainfall"),
            warmestDay: document.getElementById("insight-warmest-day"),
            lowestMoisture: document.getElementById("insight-lowest-moisture"),
            highestRainfallDay: document.getElementById("insight-highest-rainfall-day"),
            averageEt0: document.getElementById("insight-average-et0"),
            highestSolar: document.getElementById("insight-highest-solar")
        }
    };

    function init() {
        state.locationKey = getStoredLocation();
        state.historicalRange = getStoredRange("cropsense-historical-range", [7, 14, 30], 30);
        state.forecastRange = getStoredRange("cropsense-forecast-range", [24, 48, 168], 168);
        state.theme = getStoredTheme();

        elements.locationSelect.value = state.locationKey;
        elements.historicalRangeSelect.value = String(state.historicalRange);
        elements.forecastRangeSelect.value = String(state.forecastRange);

        applyTheme(state.theme);
        updateLocationText();
        updateClock();
        bindEvents();
        setupNavigation();
        loadDashboard();

        window.setInterval(updateClock, 60000);
    }

    function getStoredLocation() {
        const storedLocation = safeGetStorage("cropsense-location", "ipil");
        return LOCATIONS[storedLocation] ? storedLocation : "ipil";
    }

    function getStoredRange(storageKey, allowedValues, defaultValue) {
        const storedValue = Number(safeGetStorage(storageKey, String(defaultValue)));
        return allowedValues.includes(storedValue) ? storedValue : defaultValue;
    }

    function getStoredTheme() {
        const storedTheme = safeGetStorage("cropsense-theme", "");
        if (storedTheme === "dark" || storedTheme === "light") {
            return storedTheme;
        }

        return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
            ? "light"
            : "dark";
    }

    function safeGetStorage(key, defaultValue) {
        try {
            return window.localStorage.getItem(key) || defaultValue;
        } catch (error) {
            console.warn("CropSense could not read local storage.", error);
            return defaultValue;
        }
    }

    function safeSetStorage(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch (error) {
            console.warn("CropSense could not save a preference.", error);
        }
    }

    function bindEvents() {
        elements.locationSelect.addEventListener("change", function () {
            state.locationKey = elements.locationSelect.value;
            safeSetStorage("cropsense-location", state.locationKey);
            updateLocationText();
            loadDashboard();
        });

        elements.historicalRangeSelect.addEventListener("change", function () {
            state.historicalRange = Number(elements.historicalRangeSelect.value);
            safeSetStorage("cropsense-historical-range", String(state.historicalRange));
            loadDashboard();
        });

        elements.forecastRangeSelect.addEventListener("change", function () {
            state.forecastRange = Number(elements.forecastRangeSelect.value);
            safeSetStorage("cropsense-forecast-range", String(state.forecastRange));
            loadDashboard();
        });

        elements.refreshButton.addEventListener("click", loadDashboard);

        elements.themeToggle.addEventListener("click", function () {
            state.theme = state.theme === "dark" ? "light" : "dark";
            safeSetStorage("cropsense-theme", state.theme);
            applyTheme(state.theme);

            if (state.data) {
                try {
                    renderCharts(state.data.nasa, state.data.forecast);
                } catch (error) {
                    console.error("CropSense could not redraw charts.", error);
                    showError("CropSense could not redraw the charts. Please refresh the page.");
                }
            }
        });

        elements.menuButton.addEventListener("click", function () {
            const isOpen = document.body.classList.toggle("nav-open");
            elements.menuButton.setAttribute("aria-expanded", String(isOpen));
            elements.menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                closeMobileNavigation();
            }
        });

        document.addEventListener("click", function (event) {
            if (
                document.body.classList.contains("nav-open") &&
                !elements.sidebar.contains(event.target) &&
                !elements.menuButton.contains(event.target)
            ) {
                closeMobileNavigation();
            }
        });
    }

    function setupNavigation() {
        elements.navLinks.forEach(function (link) {
            link.addEventListener("click", function (event) {
                event.preventDefault();
                const sectionId = link.dataset.section;
                const section = document.getElementById(sectionId);

                if (section) {
                    section.scrollIntoView({ behavior: "smooth", block: "start" });
                    setActiveNavigation(sectionId);
                }

                closeMobileNavigation();
            });
        });

        if (!("IntersectionObserver" in window)) {
            return;
        }

        const observer = new IntersectionObserver(function (entries) {
            const visibleEntry = entries
                .filter(function (entry) {
                    return entry.isIntersecting;
                })
                .sort(function (first, second) {
                    return second.intersectionRatio - first.intersectionRatio;
                })[0];

            if (visibleEntry) {
                setActiveNavigation(visibleEntry.target.id);
            }
        }, {
            rootMargin: "-18% 0px -66% 0px",
            threshold: [0, 0.2, 0.5]
        });

        elements.navLinks.forEach(function (link) {
            const section = document.getElementById(link.dataset.section);
            if (section) {
                observer.observe(section);
            }
        });
    }

    function setActiveNavigation(sectionId) {
        elements.navLinks.forEach(function (link) {
            const isActive = link.dataset.section === sectionId;
            link.classList.toggle("is-active", isActive);
            if (isActive) {
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    }

    function closeMobileNavigation() {
        document.body.classList.remove("nav-open");
        elements.menuButton.setAttribute("aria-expanded", "false");
        elements.menuButton.setAttribute("aria-label", "Open navigation");
    }

    function applyTheme(theme) {
        document.documentElement.dataset.theme = theme;
        elements.themeToggle.setAttribute("aria-pressed", String(theme === "light"));
        elements.themeToggle.setAttribute(
            "aria-label",
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
        );
        elements.themeToggle.innerHTML = theme === "dark"
            ? '<span aria-hidden="true">☀</span>'
            : '<span aria-hidden="true">◐</span>';
    }

    function updateLocationText() {
        const location = LOCATIONS[state.locationKey];
        elements.selectedLocationLabel.textContent = location.name;
        elements.heroLocation.textContent = location.name;
    }

    function updateClock() {
        elements.currentDate.textContent = new Intl.DateTimeFormat("en-PH", {
            timeZone: "Asia/Manila",
            weekday: "short",
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        }).format(new Date());
    }

    async function loadDashboard() {
        if (state.abortController) {
            state.abortController.abort();
        }

        const controller = new AbortController();
        const requestId = ++state.requestId;
        state.abortController = controller;

        setLoading(true);
        hideError();

        try {
            const nasaUrl = buildNasaUrl(state.locationKey, state.historicalRange);
            const openMeteoUrl = buildOpenMeteoUrl(state.locationKey, state.forecastRange);

            const responses = await Promise.all([
                fetchJson(nasaUrl, controller.signal),
                fetchJson(openMeteoUrl, controller.signal)
            ]);

            if (requestId !== state.requestId) {
                return;
            }

            const nasa = transformNasaData(responses[0]);
            const forecast = transformOpenMeteoData(responses[1], state.forecastRange);
            const metrics = calculateMetrics(nasa, forecast);

            state.data = {
                nasa: nasa,
                forecast: forecast,
                metrics: metrics
            };

            updateDashboard(state.data);
        } catch (error) {
            if (error.name === "AbortError" || requestId !== state.requestId) {
                return;
            }

            console.error("CropSense API request failed.", error);
            state.data = null;
            clearDashboard();
            showError("CropSense could not load both API datasets. Check your internet connection and try again.");
        } finally {
            if (requestId === state.requestId) {
                setLoading(false);
                state.abortController = null;
            }
        }
    }

    function buildNasaUrl(locationKey, historicalRange) {
        const location = LOCATIONS[locationKey];
        const endDate = shiftUtcDate(getManilaToday(), -1);
        const startDate = shiftUtcDate(endDate, -(historicalRange - 1));
        const query = new URLSearchParams({
            parameters: NASA_PARAMETERS.join(","),
            community: "AG",
            longitude: String(location.longitude),
            latitude: String(location.latitude),
            start: formatYmd(startDate),
            end: formatYmd(endDate),
            format: "JSON"
        });

        return NASA_BASE_URL + "?" + query.toString();
    }

    function buildOpenMeteoUrl(locationKey, forecastRange) {
        const location = LOCATIONS[locationKey];
        const forecastDays = forecastRange <= 24 ? 1 : forecastRange <= 48 ? 2 : 7;
        const query = new URLSearchParams({
            latitude: String(location.latitude),
            longitude: String(location.longitude),
            hourly: OPEN_METEO_HOURLY_VARIABLES.join(","),
            timezone: "Asia/Manila",
            forecast_days: String(forecastDays)
        });

        return OPEN_METEO_BASE_URL + "?" + query.toString();
    }

    function getManilaToday() {
        const parts = new Intl.DateTimeFormat("en-US", {
            timeZone: "Asia/Manila",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).formatToParts(new Date());

        const values = {};
        parts.forEach(function (part) {
            if (part.type !== "literal") {
                values[part.type] = Number(part.value);
            }
        });

        return new Date(Date.UTC(values.year, values.month - 1, values.day));
    }

    function shiftUtcDate(date, dayOffset) {
        return new Date(Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth(),
            date.getUTCDate() + dayOffset
        ));
    }

    function formatYmd(date) {
        return [
            date.getUTCFullYear(),
            String(date.getUTCMonth() + 1).padStart(2, "0"),
            String(date.getUTCDate()).padStart(2, "0")
        ].join("");
    }

    async function fetchJson(url, signal) {
        const response = await fetch(url, {
            method: "GET",
            signal: signal
        });

        if (!response.ok) {
            throw new Error("The API returned HTTP status " + response.status + ".");
        }

        const responseData = await response.json();
        if (!responseData || typeof responseData !== "object") {
            throw new Error("The API returned an invalid response.");
        }

        return responseData;
    }

    function transformNasaData(responseData) {
        const parameter = responseData && responseData.properties && responseData.properties.parameter;
        if (
            !parameter ||
            !parameter.T2M ||
            !parameter.PRECTOTCORR ||
            !parameter.RH2M ||
            !parameter.ALLSKY_SFC_SW_DWN
        ) {
            throw new Error("NASA POWER response structure is incomplete.");
        }

        const dateKeys = Array.from(new Set([
            ...Object.keys(parameter.T2M),
            ...Object.keys(parameter.PRECTOTCORR),
            ...Object.keys(parameter.RH2M),
            ...Object.keys(parameter.ALLSKY_SFC_SW_DWN)
        ])).sort();

        const rows = dateKeys.map(function (dateKey) {
            const date = parseNasaDate(dateKey);
            if (!date) {
                return null;
            }

            return {
                dateKey: dateKey,
                date: date,
                temperature: cleanNasaValue(parameter.T2M[dateKey]),
                rainfall: cleanNasaValue(parameter.PRECTOTCORR[dateKey]),
                humidity: cleanNasaValue(parameter.RH2M[dateKey]),
                solarRadiation: cleanNasaValue(parameter.ALLSKY_SFC_SW_DWN[dateKey])
            };
        }).filter(function (row) {
            return row && (
                row.temperature !== null ||
                row.rainfall !== null ||
                row.humidity !== null ||
                row.solarRadiation !== null
            );
        });

        if (rows.length === 0) {
            throw new Error("NASA POWER returned no valid historical values.");
        }

        return {
            rows: rows,
            solarRows: rows.filter(function (row) {
                return row.solarRadiation !== null;
            })
        };
    }

    function parseNasaDate(dateKey) {
        const match = /^(\d{4})(\d{2})(\d{2})$/.exec(dateKey);
        if (!match) {
            return null;
        }

        return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    }

    function cleanNasaValue(value) {
        if (value === null || value === undefined || value === "") {
            return null;
        }

        const number = Number(value);
        return Number.isFinite(number) && number > -999 ? number : null;
    }

    function transformOpenMeteoData(responseData, forecastRange) {
        const hourly = responseData && responseData.hourly;
        if (!hourly || !Array.isArray(hourly.time)) {
            throw new Error("Open-Meteo response structure is incomplete.");
        }

        const requiredArrays = [
            "temperature_2m",
            "precipitation",
            "et0_fao_evapotranspiration",
            "soil_moisture_0_to_10cm",
            "soil_moisture_10_to_40cm",
            "soil_moisture_40_to_100cm"
        ];

        requiredArrays.forEach(function (variableName) {
            if (!Array.isArray(hourly[variableName])) {
                throw new Error("Open-Meteo response is missing " + variableName + ".");
            }
        });

        const rows = hourly.time.map(function (time, index) {
            const date = parseOpenMeteoTime(time);
            if (!date) {
                return null;
            }

            return {
                time: time,
                dateKey: time.slice(0, 10),
                date: date,
                temperature: cleanForecastValue(hourly.temperature_2m[index]),
                precipitation: cleanForecastValue(hourly.precipitation[index]),
                et0: cleanForecastValue(hourly.et0_fao_evapotranspiration[index]),
                soil0To10: convertSoilMoisture(hourly.soil_moisture_0_to_10cm[index]),
                soil10To40: convertSoilMoisture(hourly.soil_moisture_10_to_40cm[index]),
                soil40To100: convertSoilMoisture(hourly.soil_moisture_40_to_100cm[index])
            };
        }).filter(function (row) {
            return row !== null;
        }).slice(0, forecastRange);

        if (rows.length === 0) {
            throw new Error("Open-Meteo returned no valid forecast hours.");
        }

        return {
            rows: rows,
            dailyRows: aggregateForecastByDay(rows)
        };
    }

    function parseOpenMeteoTime(time) {
        const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(time);
        if (!match) {
            return null;
        }

        return new Date(Date.UTC(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3]),
            Number(match[4]),
            Number(match[5])
        ));
    }

    function cleanForecastValue(value) {
        if (value === null || value === undefined || value === "") {
            return null;
        }

        const number = Number(value);
        return Number.isFinite(number) ? number : null;
    }

    function convertSoilMoisture(value) {
        const number = cleanForecastValue(value);
        return number === null ? null : number * 100;
    }

    function aggregateForecastByDay(rows) {
        const days = new Map();

        rows.forEach(function (row) {
            if (!days.has(row.dateKey)) {
                days.set(row.dateKey, {
                    dateKey: row.dateKey,
                    precipitationValues: [],
                    et0Values: [],
                    precipitationMissing: false,
                    et0Missing: false
                });
            }

            const day = days.get(row.dateKey);
            if (row.precipitation === null) {
                day.precipitationMissing = true;
            } else {
                day.precipitationValues.push(row.precipitation);
            }

            if (row.et0 === null) {
                day.et0Missing = true;
            } else {
                day.et0Values.push(row.et0);
            }
        });

        return Array.from(days.values()).map(function (day) {
            const precipitation = !day.precipitationMissing && day.precipitationValues.length > 0
                ? sum(day.precipitationValues)
                : null;
            const et0 = !day.et0Missing && day.et0Values.length > 0
                ? sum(day.et0Values)
                : null;

            return {
                dateKey: day.dateKey,
                date: parseDateKey(day.dateKey),
                precipitation: precipitation,
                et0: et0,
                waterBalance: precipitation !== null && et0 !== null
                    ? precipitation - et0
                    : null
            };
        }).sort(function (first, second) {
            return first.dateKey.localeCompare(second.dateKey);
        });
    }

    function parseDateKey(dateKey) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
        if (!match) {
            return null;
        }

        return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    }

    function calculateMetrics(nasa, forecast) {
        return {
            averageTemperature: average(nasa.rows.map(function (row) {
                return row.temperature;
            })),
            totalForecastRainfall: sumValues(forecast.rows.map(function (row) {
                return row.precipitation;
            })),
            averageSoilMoisture: average(forecast.rows.flatMap(function (row) {
                return [row.soil0To10, row.soil10To40, row.soil40To100];
            })),
            averageEt0: average(forecast.dailyRows.map(function (row) {
                return row.et0;
            })),
            averageHumidity: average(nasa.rows.map(function (row) {
                return row.humidity;
            }))
        };
    }

    function average(values) {
        const validValues = values.filter(function (value) {
            return Number.isFinite(value);
        });

        if (validValues.length === 0) {
            return null;
        }

        return sum(validValues) / validValues.length;
    }

    function sumValues(values) {
        if (values.length === 0 || values.some(function (value) {
            return !Number.isFinite(value);
        })) {
            return null;
        }

        return sum(values);
    }

    function sum(values) {
        return values.reduce(function (total, value) {
            return total + value;
        }, 0);
    }

    function updateDashboard(data) {
        updateLocationText();
        updateHeroSummary(data.forecast);
        updateMetrics(data.metrics);
        updateInsights(data.nasa, data.forecast, data.metrics);
        renderCharts(data.nasa, data.forecast);
        elements.lastUpdated.textContent = formatManilaTime(new Date());
    }

    function updateHeroSummary(forecast) {
        elements.heroForecastSummary.textContent =
            formatForecastPeriod(state.forecastRange) +
            " forecast · " +
            forecast.rows.length +
            " hourly records";
    }

    function formatForecastPeriod(hours) {
        return hours === 168 ? "7-day" : hours + "-hour";
    }

    function updateMetrics(metrics) {
        setMetricValue("averageTemperature", metrics.averageTemperature, "°C", 1);
        setMetricValue("totalForecastRainfall", metrics.totalForecastRainfall, "mm", 1);
        setMetricValue("averageSoilMoisture", metrics.averageSoilMoisture, "%", 1);
        setMetricValue("averageEt0", metrics.averageEt0, "mm/day", 2);
        setMetricValue("averageHumidity", metrics.averageHumidity, "%", 1);

        elements.metricDescriptions.averageTemperature.textContent =
            state.historicalRange + "-day NASA historical period";
        elements.metricDescriptions.totalForecastRainfall.textContent =
            formatForecastPeriod(state.forecastRange) + " Open-Meteo forecast";
        elements.metricDescriptions.averageSoilMoisture.textContent =
            "Average across 0-100 cm forecast depths";
        elements.metricDescriptions.averageEt0.textContent =
            "Daily average from hourly reference ET0";
        elements.metricDescriptions.averageHumidity.textContent =
            state.historicalRange + "-day NASA historical period";
    }

    function setMetricValue(metricKey, value, unit, decimals) {
        const element = elements.metricValues[metricKey];
        element.textContent = value === null
            ? "—"
            : formatNumber(value, decimals) + " " + unit;
    }

    function formatNumber(value, decimals) {
        return new Intl.NumberFormat("en-US", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }).format(value);
    }

    function updateInsights(nasa, forecast, metrics) {
        const highestRainfall = findMaxRow(nasa.rows, "rainfall");
        const warmestDay = findMaxRow(nasa.rows, "temperature");
        const highestSolar = findMaxRow(nasa.solarRows, "solarRadiation");
        const highestRainfallDay = findMaxRow(forecast.dailyRows, "precipitation");

        const moistureRows = forecast.rows.map(function (row) {
            return {
                date: row.date,
                value: average([row.soil0To10, row.soil10To40, row.soil40To100])
            };
        });
        const lowestMoisture = findMinRow(moistureRows, "value");

        elements.insights.highestRainfall.textContent = highestRainfall
            ? formatNumber(highestRainfall.rainfall, 2) + " mm/day · " + formatNasaDate(highestRainfall.date)
            : "No valid rainfall value";
        elements.insights.warmestDay.textContent = warmestDay
            ? formatNumber(warmestDay.temperature, 2) + " °C · " + formatNasaDate(warmestDay.date)
            : "No valid temperature value";
        elements.insights.lowestMoisture.textContent = lowestMoisture
            ? formatNumber(lowestMoisture.value, 1) + "% · " + formatOpenMeteoTime(lowestMoisture.date)
            : "No valid soil moisture value";
        elements.insights.highestRainfallDay.textContent = highestRainfallDay
            ? formatNumber(highestRainfallDay.precipitation, 2) + " mm/day · " + formatDateKey(highestRainfallDay.dateKey)
            : "No valid daily rainfall value";
        elements.insights.averageEt0.textContent = metrics.averageEt0 !== null
            ? formatNumber(metrics.averageEt0, 2) + " mm/day average"
            : "No valid reference ET0 value";
        elements.insights.highestSolar.textContent = highestSolar
            ? formatNumber(highestSolar.solarRadiation / 3.6, 2) + " kWh/m²/day · " + formatNasaDate(highestSolar.date)
            : "No valid solar radiation value";
    }

    function findMaxRow(rows, fieldName) {
        return rows.reduce(function (currentMax, row) {
            if (!Number.isFinite(row[fieldName])) {
                return currentMax;
            }

            return !currentMax || row[fieldName] > currentMax[fieldName] ? row : currentMax;
        }, null);
    }

    function findMinRow(rows, fieldName) {
        return rows.reduce(function (currentMin, row) {
            if (!Number.isFinite(row[fieldName])) {
                return currentMin;
            }

            return !currentMin || row[fieldName] < currentMin[fieldName] ? row : currentMin;
        }, null);
    }

    function formatNasaDate(date) {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: "UTC",
            month: "short",
            day: "numeric"
        }).format(date);
    }

    function formatOpenMeteoTime(date) {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: "UTC",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        }).format(date);
    }

    function formatDateKey(dateKey) {
        return formatNasaDate(parseDateKey(dateKey));
    }

    function formatManilaTime(date) {
        return new Intl.DateTimeFormat("en-PH", {
            timeZone: "Asia/Manila",
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        }).format(date);
    }

    function setLoading(isLoading) {
        elements.loadingIndicator.hidden = !isLoading;
        elements.main.setAttribute("aria-busy", String(isLoading));
        elements.refreshButton.disabled = isLoading;
        elements.refreshButton.innerHTML = isLoading
            ? '<span aria-hidden="true">↻</span> Refreshing'
            : '<span aria-hidden="true">↻</span> Refresh';
    }

    function showError(message) {
        elements.errorText.textContent = message;
        elements.errorMessage.hidden = false;
    }

    function hideError() {
        elements.errorMessage.hidden = true;
    }

    function clearDashboard() {
        state.data = null;
        destroyAllCharts();

        Object.keys(elements.metricValues).forEach(function (metricKey) {
            elements.metricValues[metricKey].textContent = "—";
        });

        elements.metricDescriptions.averageTemperature.textContent = "Awaiting historical climate data";
        elements.metricDescriptions.totalForecastRainfall.textContent = "Awaiting forecast data";
        elements.metricDescriptions.averageSoilMoisture.textContent = "Awaiting forecast data";
        elements.metricDescriptions.averageEt0.textContent = "Awaiting forecast data";
        elements.metricDescriptions.averageHumidity.textContent = "Awaiting historical climate data";

        Object.keys(elements.insights).forEach(function (insightKey) {
            elements.insights[insightKey].textContent = "Awaiting data";
        });

        [
            "rainfall-temperature-chart",
            "soil-moisture-chart",
            "water-demand-chart",
            "solar-energy-chart"
        ].forEach(function (chartId) {
            setChartEmptyState(chartId, true, "No valid API data is available.");
        });

        elements.lastUpdated.textContent = "Not yet updated";
    }

    function renderCharts(nasa, forecast) {
        if (!window.Chart) {
            throw new Error("Chart.js could not be loaded.");
        }

        destroyAllCharts();
        const theme = getChartTheme();

        window.Chart.defaults.font.family = "Segoe UI, Arial, sans-serif";
        window.Chart.defaults.color = theme.text;
        window.Chart.defaults.borderColor = theme.grid;

        createRainfallTemperatureChart(nasa, theme);
        createSoilMoistureChart(forecast, theme);
        createWaterDemandChart(forecast, theme);
        createSolarEnergyChart(nasa, theme);
    }

    function getChartTheme() {
        const isLight = document.documentElement.dataset.theme === "light";
        return {
            text: isLight ? "#16342a" : "#a6b9aa",
            grid: isLight ? "rgba(22,52,42,.12)" : "rgba(243,247,240,.08)",
            tooltip: isLight ? "#ffffff" : "#0d2920",
            primary: "#19a66a",
            lime: "#a3e635",
            gold: "#e9b949",
            blue: "#64b5f6"
        };
    }

    function createRainfallTemperatureChart(nasa, theme) {
        if (nasa.rows.length === 0) {
            setChartEmptyState("rainfall-temperature-chart", true, "No valid historical rainfall or temperature values.");
            return;
        }

        const labels = nasa.rows.map(function (row) {
            return formatNasaDate(row.date);
        });

        createChart("rainfall-temperature-chart", {
            type: "bar",
            data: {
                labels: labels,
                datasets: [
                    {
                        type: "bar",
                        label: "Rainfall (mm/day)",
                        data: nasa.rows.map(function (row) {
                            return row.rainfall;
                        }),
                        yAxisID: "yRain",
                        backgroundColor: "rgba(25,166,106,.72)",
                        borderColor: theme.primary,
                        borderWidth: 1,
                        borderRadius: 5,
                        order: 2
                    },
                    {
                        type: "line",
                        label: "Temperature (°C)",
                        data: nasa.rows.map(function (row) {
                            return row.temperature;
                        }),
                        yAxisID: "yTemperature",
                        borderColor: theme.gold,
                        backgroundColor: "rgba(233,185,73,.12)",
                        borderWidth: 2.5,
                        pointRadius: 2,
                        pointHoverRadius: 4,
                        tension: 0.28,
                        order: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: "index",
                    intersect: false
                },
                plugins: getChartPlugins(theme, "Historical Rainfall & Temperature Trends"),
                scales: {
                    x: getChartXAxis(theme, "Date"),
                    yRain: {
                        type: "linear",
                        position: "left",
                        beginAtZero: true,
                        grid: {
                            color: theme.grid
                        },
                        ticks: {
                            color: theme.text
                        },
                        title: {
                            display: true,
                            text: "Rainfall (mm/day)",
                            color: theme.text
                        }
                    },
                    yTemperature: {
                        type: "linear",
                        position: "right",
                        grid: {
                            drawOnChartArea: false
                        },
                        ticks: {
                            color: theme.text
                        },
                        title: {
                            display: true,
                            text: "Temperature (°C)",
                            color: theme.text
                        }
                    }
                }
            }
        });
    }

    function createSoilMoistureChart(forecast, theme) {
        if (forecast.rows.length === 0) {
            setChartEmptyState("soil-moisture-chart", true, "No valid forecast soil moisture values.");
            return;
        }

        createChart("soil-moisture-chart", {
            type: "line",
            data: {
                labels: forecast.rows.map(function (row) {
                    return formatOpenMeteoTime(row.date);
                }),
                datasets: [
                    createLineDataset("Surface soil (0-10 cm)", forecast.rows.map(function (row) {
                        return row.soil0To10;
                    }), theme.lime),
                    createLineDataset("Middle root zone (10-40 cm)", forecast.rows.map(function (row) {
                        return row.soil10To40;
                    }), theme.primary),
                    createLineDataset("Deep soil (40-100 cm)", forecast.rows.map(function (row) {
                        return row.soil40To100;
                    }), theme.gold)
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: "index",
                    intersect: false
                },
                plugins: getChartPlugins(theme, "Root-Zone Soil Moisture Monitor"),
                scales: {
                    x: getChartXAxis(theme, "Forecast time"),
                    y: {
                        beginAtZero: true,
                        suggestedMax: 100,
                        grid: {
                            color: theme.grid
                        },
                        ticks: {
                            color: theme.text,
                            callback: function (value) {
                                return value + "%";
                            }
                        },
                        title: {
                            display: true,
                            text: "Soil Moisture (%)",
                            color: theme.text
                        }
                    }
                }
            }
        });
    }

    function createLineDataset(label, data, color) {
        return {
            label: label,
            data: data,
            borderColor: color,
            backgroundColor: color,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.24,
            spanGaps: false
        };
    }

    function createWaterDemandChart(forecast, theme) {
        if (forecast.dailyRows.length === 0) {
            setChartEmptyState("water-demand-chart", true, "No valid daily forecast values.");
            return;
        }

        createChart("water-demand-chart", {
            type: "bar",
            data: {
                labels: forecast.dailyRows.map(function (row) {
                    return formatDateKey(row.dateKey);
                }),
                datasets: [
                    {
                        label: "Daily precipitation (mm/day)",
                        data: forecast.dailyRows.map(function (row) {
                            return row.precipitation;
                        }),
                        backgroundColor: "rgba(25,166,106,.72)",
                        borderColor: theme.primary,
                        borderWidth: 1,
                        borderRadius: 5
                    },
                    {
                        label: "Reference ET0 (mm/day)",
                        data: forecast.dailyRows.map(function (row) {
                            return row.et0;
                        }),
                        backgroundColor: "rgba(233,185,73,.68)",
                        borderColor: theme.gold,
                        borderWidth: 1,
                        borderRadius: 5
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: "index",
                    intersect: false
                },
                plugins: getChartPlugins(theme, "Rainfall vs. Reference Evapotranspiration", function (context) {
                    const row = forecast.dailyRows[context[0].dataIndex];
                    return row.waterBalance === null
                        ? ["Water balance indicator unavailable"]
                        : ["Rainfall - reference ET0: " + formatNumber(row.waterBalance, 2) + " mm/day"];
                }),
                scales: {
                    x: getChartXAxis(theme, "Date"),
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: theme.grid
                        },
                        ticks: {
                            color: theme.text
                        },
                        title: {
                            display: true,
                            text: "mm/day",
                            color: theme.text
                        }
                    }
                }
            }
        });
    }

    function createSolarEnergyChart(nasa, theme) {
        if (nasa.solarRows.length === 0) {
            setChartEmptyState("solar-energy-chart", true, "No valid historical solar radiation values.");
            return;
        }

        createChart("solar-energy-chart", {
            type: "line",
            data: {
                labels: nasa.solarRows.map(function (row) {
                    return formatNasaDate(row.date);
                }),
                datasets: [
                    {
                        label: "Solar energy (kWh/m²/day)",
                        data: nasa.solarRows.map(function (row) {
                            return row.solarRadiation / 3.6;
                        }),
                        borderColor: theme.lime,
                        backgroundColor: "rgba(163,230,53,.18)",
                        borderWidth: 2.5,
                        pointRadius: 2,
                        pointHoverRadius: 5,
                        fill: true,
                        tension: 0.28
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: "index",
                    intersect: false
                },
                plugins: getChartPlugins(theme, "Solar Energy Availability"),
                scales: {
                    x: getChartXAxis(theme, "Date"),
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: theme.grid
                        },
                        ticks: {
                            color: theme.text
                        },
                        title: {
                            display: true,
                            text: "kWh/m²/day",
                            color: theme.text
                        }
                    }
                }
            }
        });
    }

    function getChartPlugins(theme, title, afterBodyCallback) {
        const plugins = {
            title: {
                display: true,
                text: title,
                color: theme.text,
                font: {
                    size: 15,
                    weight: "700"
                },
                padding: {
                    bottom: 16
                }
            },
            legend: {
                labels: {
                    color: theme.text,
                    usePointStyle: true,
                    boxWidth: 8,
                    padding: 18
                }
            },
            tooltip: {
                backgroundColor: theme.tooltip,
                titleColor: theme.text,
                bodyColor: theme.text,
                borderColor: theme.grid,
                borderWidth: 1,
                padding: 12,
                callbacks: {
                    label: function (context) {
                        if (!Number.isFinite(context.parsed.y)) {
                            return context.dataset.label + ": unavailable";
                        }
                        return context.dataset.label + ": " + formatNumber(context.parsed.y, 2);
                    }
                }
            }
        };

        if (afterBodyCallback) {
            plugins.tooltip.callbacks.afterBody = afterBodyCallback;
        }

        return plugins;
    }

    function getChartXAxis(theme, titleText) {
        return {
            grid: {
                display: false
            },
            ticks: {
                color: theme.text,
                maxTicksLimit: 12,
                maxRotation: 0,
                autoSkip: true
            },
            title: {
                display: true,
                text: titleText,
                color: theme.text
            }
        };
    }

    function createChart(chartId, config) {
        destroyChart(chartId);
        const canvas = document.getElementById(chartId);
        if (!canvas) {
            throw new Error("Chart canvas is missing: " + chartId);
        }

        chartInstances[chartId] = new window.Chart(canvas.getContext("2d"), config);
        setChartEmptyState(chartId, false);
    }

    function destroyChart(chartId) {
        if (chartInstances[chartId]) {
            chartInstances[chartId].destroy();
            delete chartInstances[chartId];
        }
    }

    function destroyAllCharts() {
        Object.keys(chartInstances).forEach(function (chartId) {
            destroyChart(chartId);
        });
    }

    function setChartEmptyState(chartId, isEmpty, emptyMessage) {
        const canvas = document.getElementById(chartId);
        if (!canvas || !canvas.parentElement) {
            return;
        }

        const wrapper = canvas.parentElement;
        wrapper.classList.toggle("is-empty", isEmpty);
        if (emptyMessage) {
            wrapper.dataset.emptyMessage = emptyMessage;
        }
    }

    init();
})();
