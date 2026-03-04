// ===== BLE Configuration =====
const SERVICE_UUID = "12345678-1234-1234-1234-1234567890ab";
const CHARACTERISTIC_UUID = "abcd1234-5678-1234-5678-abcdef123456";

let bleDevice = null;
let bleCharacteristic = null;

// ===== DOM References =====
const connectBtn = document.getElementById("connectBtn");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");

// ===== Health Ranges =====
const HEALTH_RANGES = {
    hr: { low: [0, 59], normal: [60, 100], high: [101, 130], unit: "bpm" },
    spo2: { low: [0, 89], normal: [95, 100], high: null, unit: "%", abnormalBelow: 90 },
    temp: { low: [0, 36.0], normal: [36.1, 37.2], high: [37.3, 39], unit: "°C" },
    hyd: { low: [0, 39], normal: [40, 60], high: [61, 100], unit: "%" },
    hb: { low: [0, 11.9], normal: [12, 17.5], high: [17.6, 25], unit: "g/dL" },
    glucose: { low: [0, 69], normal: [70, 140], high: [141, 200], unit: "mg/dL" }
};

// ===== Data History (last 20 readings) =====
const MAX_HISTORY = 20;
const dataHistory = {
    hr: [], spo2: [], temp: [], hyd: [], hb: [], glucose: []
};
const timeLabels = [];

// ===== Chart Colors =====
const CHART_COLORS = {
    hr: { line: "#f87171", fill: "rgba(248, 113, 113, 0.1)" },
    spo2: { line: "#60a5fa", fill: "rgba(96, 165, 250, 0.1)" },
    temp: { line: "#fbbf24", fill: "rgba(251, 191, 36, 0.1)" },
    hyd: { line: "#22d3ee", fill: "rgba(34, 211, 238, 0.1)" },
    hb: { line: "#a78bfa", fill: "rgba(167, 139, 250, 0.1)" },
    glucose: { line: "#34d399", fill: "rgba(52, 211, 153, 0.1)" }
};

// ===== Sparkline Charts (per card) =====
const sparklines = {};
const comboCharts = {};

// Create sparkline options
function sparklineConfig(metricId) {
    const color = CHART_COLORS[metricId];
    return {
        type: "line",
        data: {
            labels: [],
            datasets: [{
                data: [],
                borderColor: color.line,
                backgroundColor: color.fill,
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                pointHitRadius: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: {
                x: { display: false },
                y: { display: false }
            },
            animation: { duration: 400 }
        }
    };
}

// Initialize sparklines
function initSparklines() {
    const metrics = ["hr", "spo2", "temp", "hyd", "hb", "glucose"];
    metrics.forEach(id => {
        const canvas = document.getElementById(`chart-${id}`);
        if (canvas) {
            sparklines[id] = new Chart(canvas.getContext("2d"), sparklineConfig(id));
        }
    });
}

// ===== Combo Charts (large panels) =====
function comboChartConfig(datasets) {
    return {
        type: "line",
        data: {
            labels: [],
            datasets: datasets.map(ds => ({
                label: ds.label,
                data: [],
                borderColor: ds.color,
                backgroundColor: ds.fill,
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 3,
                pointBackgroundColor: ds.color,
                pointBorderColor: "transparent",
                pointHoverRadius: 6
            }))
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: {
                    position: "top",
                    labels: {
                        color: "#94a3b8",
                        font: { family: "Inter", size: 11, weight: "600" },
                        boxWidth: 12,
                        boxHeight: 3,
                        borderRadius: 2,
                        useBorderRadius: true,
                        padding: 16
                    }
                },
                tooltip: {
                    backgroundColor: "rgba(15, 23, 42, 0.9)",
                    titleColor: "#e2e8f0",
                    bodyColor: "#94a3b8",
                    borderColor: "rgba(148, 163, 184, 0.15)",
                    borderWidth: 1,
                    cornerRadius: 10,
                    padding: 12,
                    titleFont: { family: "Inter", weight: "600" },
                    bodyFont: { family: "Inter" }
                }
            },
            scales: {
                x: {
                    grid: { color: "rgba(148, 163, 184, 0.06)" },
                    ticks: { color: "#475569", font: { family: "Inter", size: 10 }, maxTicksLimit: 8 }
                },
                y: {
                    grid: { color: "rgba(148, 163, 184, 0.06)" },
                    ticks: { color: "#475569", font: { family: "Inter", size: 10 } }
                }
            },
            animation: { duration: 500 }
        }
    };
}

function initComboCharts() {
    // Heart Rate & SpO2
    const ctx1 = document.getElementById("chart-combo-1");
    if (ctx1) {
        comboCharts["combo1"] = new Chart(ctx1.getContext("2d"), comboChartConfig([
            { label: "Heart Rate (bpm)", color: CHART_COLORS.hr.line, fill: CHART_COLORS.hr.fill },
            { label: "SpO2 (%)", color: CHART_COLORS.spo2.line, fill: CHART_COLORS.spo2.fill }
        ]));
    }

    // Temperature & Hydration
    const ctx2 = document.getElementById("chart-combo-2");
    if (ctx2) {
        comboCharts["combo2"] = new Chart(ctx2.getContext("2d"), comboChartConfig([
            { label: "Temperature (°C)", color: CHART_COLORS.temp.line, fill: CHART_COLORS.temp.fill },
            { label: "Hydration (%)", color: CHART_COLORS.hyd.line, fill: CHART_COLORS.hyd.fill }
        ]));
    }

    // Hemoglobin & Glucose
    const ctx3 = document.getElementById("chart-combo-3");
    if (ctx3) {
        comboCharts["combo3"] = new Chart(ctx3.getContext("2d"), comboChartConfig([
            { label: "Hemoglobin (g/dL)", color: CHART_COLORS.hb.line, fill: CHART_COLORS.hb.fill },
            { label: "Glucose (mg/dL)", color: CHART_COLORS.glucose.line, fill: CHART_COLORS.glucose.fill }
        ]));
    }
}

// ===== Determine Health Status =====
function getHealthStatus(metricId, value) {
    const range = HEALTH_RANGES[metricId];
    if (!range || value === null || value === undefined) return null;

    const v = parseFloat(value);
    if (isNaN(v)) return null;

    // Special case: SpO2 abnormal below 90
    if (range.abnormalBelow !== undefined && v < range.abnormalBelow) return "abnormal";

    if (range.low && v >= range.low[0] && v <= range.low[1]) return "low";
    if (range.normal && v >= range.normal[0] && v <= range.normal[1]) return "normal";
    if (range.high && v >= range.high[0] && v <= range.high[1]) return "high";

    // Out of any defined range → abnormal
    if (range.high && v > range.high[1]) return "abnormal";
    if (range.low && v < range.low[0]) return "abnormal";

    // Between low max and normal min → low
    return "low";
}

// ===== Update Badge =====
function updateBadge(metricId, value) {
    const badge = document.getElementById(`${metricId}-badge`);
    if (!badge) return;

    const status = getHealthStatus(metricId, value);
    if (!status) {
        badge.textContent = "--";
        badge.className = "health-badge";
        return;
    }

    const labels = { low: "Low", normal: "Normal", high: "High", abnormal: "Abnormal" };
    badge.textContent = labels[status];
    badge.className = `health-badge status-${status}`;
}

// ===== Update Charts with New Data Point =====
function pushDataPoint(metricId, value) {
    const v = parseFloat(value);
    if (isNaN(v)) return;

    dataHistory[metricId].push(v);
    if (dataHistory[metricId].length > MAX_HISTORY) {
        dataHistory[metricId].shift();
    }

    // Time label
    const now = new Date();
    const label = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    if (timeLabels.length < dataHistory[metricId].length) {
        timeLabels.push(label);
    }
    if (timeLabels.length > MAX_HISTORY) {
        timeLabels.shift();
    }

    updateSparkline(metricId);
    updateComboCharts();
}

function updateSparkline(metricId) {
    const chart = sparklines[metricId];
    if (!chart) return;

    chart.data.labels = [...timeLabels].slice(-dataHistory[metricId].length);
    chart.data.datasets[0].data = [...dataHistory[metricId]];
    chart.update("none");
}

function updateComboCharts() {
    const labels = [...timeLabels];

    // Combo 1: HR + SpO2
    if (comboCharts.combo1) {
        comboCharts.combo1.data.labels = labels;
        comboCharts.combo1.data.datasets[0].data = [...dataHistory.hr];
        comboCharts.combo1.data.datasets[1].data = [...dataHistory.spo2];
        comboCharts.combo1.update("none");
    }

    // Combo 2: Temp + Hydration
    if (comboCharts.combo2) {
        comboCharts.combo2.data.labels = labels;
        comboCharts.combo2.data.datasets[0].data = [...dataHistory.temp];
        comboCharts.combo2.data.datasets[1].data = [...dataHistory.hyd];
        comboCharts.combo2.update("none");
    }

    // Combo 3: Hb + Glucose
    if (comboCharts.combo3) {
        comboCharts.combo3.data.labels = labels;
        comboCharts.combo3.data.datasets[0].data = [...dataHistory.hb];
        comboCharts.combo3.data.datasets[1].data = [...dataHistory.glucose];
        comboCharts.combo3.update("none");
    }
}

// ===== Connect to BLE Device =====
async function connectBLE() {
    try {
        setConnectionState("connecting");

        bleDevice = await navigator.bluetooth.requestDevice({
            filters: [{ name: "HealthMonitor" }],
            optionalServices: [SERVICE_UUID]
        });

        bleDevice.addEventListener("gattserverdisconnected", onDisconnected);
        await connectToServer();
        setConnectionState("connected");

    } catch (error) {
        console.error("Connection failed:", error);
        setConnectionState("disconnected");
    }
}

// ===== Connect to GATT Server =====
async function connectToServer() {
    const server = await bleDevice.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    bleCharacteristic = await service.getCharacteristic(CHARACTERISTIC_UUID);

    await bleCharacteristic.startNotifications();
    bleCharacteristic.addEventListener(
        "characteristicvaluechanged",
        handleBLEData
    );
}

// ===== Handle Incoming BLE Data =====
function handleBLEData(event) {
    const raw = new TextDecoder().decode(event.target.value);

    try {
        const data = JSON.parse(raw);

        if (data.hr !== undefined) updateMetric("hr", data.hr);
        if (data.spo2 !== undefined) updateMetric("spo2", data.spo2);
        if (data.temp !== undefined) updateMetric("temp", data.temp);
        if (data.hydration !== undefined) updateMetric("hyd", data.hydration);
        if (data.hb !== undefined) updateMetric("hb", data.hb);
        if (data.glucose !== undefined) updateMetric("glucose", data.glucose);

    } catch (e) {
        console.error("JSON parse error:", e);
    }
}

// ===== Single update function: value + badge + chart =====
function updateMetric(id, value) {
    // Update displayed value
    const el = document.getElementById(id);
    if (el) {
        el.innerText = value;
        el.classList.remove("updating");
        void el.offsetWidth;
        el.classList.add("updating");
    }

    // Update health badge
    updateBadge(id, value);

    // Push to history & update charts
    pushDataPoint(id, value);
}

// ===== Auto-Reconnect =====
function onDisconnected() {
    setConnectionState("reconnecting");

    setTimeout(async () => {
        try {
            await connectToServer();
            setConnectionState("connected");
        } catch (error) {
            console.error("Reconnection failed:", error);
            setConnectionState("disconnected");
        }
    }, 2000);
}

// ===== UI State for Connection =====
function setConnectionState(state) {
    statusDot.className = "status-dot";

    switch (state) {
        case "connecting":
            statusText.textContent = "Connecting…";
            statusDot.classList.add("reconnecting");
            connectBtn.disabled = true;
            connectBtn.querySelector("span").textContent = "Connecting…";
            break;

        case "connected":
            statusText.textContent = "Connected";
            statusDot.classList.add("connected");
            connectBtn.disabled = true;
            connectBtn.querySelector("span").textContent = "Connected";
            connectBtn.style.background = "linear-gradient(135deg, #059669, #10b981)";
            connectBtn.style.boxShadow = "0 4px 20px rgba(16, 185, 129, 0.3)";
            break;

        case "reconnecting":
            statusText.textContent = "Reconnecting…";
            statusDot.classList.add("reconnecting");
            connectBtn.querySelector("span").textContent = "Reconnecting…";
            connectBtn.style.background = "linear-gradient(135deg, #d97706, #f59e0b)";
            connectBtn.style.boxShadow = "0 4px 20px rgba(245, 158, 11, 0.3)";
            break;

        case "disconnected":
        default:
            statusText.textContent = "Disconnected";
            connectBtn.disabled = false;
            connectBtn.querySelector("span").textContent = "Connect Device";
            connectBtn.style.background = "";
            connectBtn.style.boxShadow = "";
            break;
    }
}

// ===== Set all values to 0 on load =====
function setInitialZeros() {
    const metrics = ["hr", "spo2", "temp", "hyd", "hb", "glucose"];
    metrics.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = "0";
    });
}

// ===== Initialize =====
document.addEventListener("DOMContentLoaded", () => {
    initSparklines();
    initComboCharts();
    setInitialZeros();
});