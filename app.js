const APP_VERSION = "v1.3.2";

const defaults = {
  initialAmount: 1000000,
  monthlyAmount: 30000,
  annualRate: 5,
  years: 20
};

const targetDefaults = {
  targetAmount: 20000000,
  targetInitialAmount: 1000000,
  targetAnnualRate: 5,
  targetYears: 30
};

const fieldSettings = {
  initialAmount: { min: 0, max: 50000000, step: 10000, decimals: 0, format: "yen", padType: "money" },
  monthlyAmount: { min: 0, max: 300000, step: 1000, decimals: 0, format: "yen", padType: "money" },
  annualRate: { min: 0, max: 15, step: 0.1, decimals: 1, padType: "decimal" },
  years: { min: 0, max: 30, step: 1, decimals: 0, padType: "integer" },
  targetAmount: { min: 0, max: 100000000, step: 100000, decimals: 0, format: "yen", padType: "money" },
  targetInitialAmount: { min: 0, max: 50000000, step: 10000, decimals: 0, format: "yen", padType: "money" },
  targetAnnualRate: { min: 0, max: 15, step: 0.1, decimals: 1, padType: "decimal" },
  targetYears: { min: 0, max: 30, step: 1, decimals: 0, padType: "integer" }
};

const form = document.querySelector("#simulation-form");
const resetButton = document.querySelector("#resetButton");
const modeTabs = document.querySelectorAll(".mode-tab");
const modePanels = document.querySelectorAll("[data-mode-panel]");
const fields = Object.fromEntries(
  Object.keys(fieldSettings).map((key) => [
    key,
    {
      number: document.querySelector(`#${key}`),
      range: document.querySelector(`#${key}Range`)
    }
  ])
);

const futureValueElement = document.querySelector("#futureValue");
const futureApproxElement = document.querySelector("#futureApprox");
const principalElement = document.querySelector("#principal");
const profitElement = document.querySelector("#profit");
const profitRateElement = document.querySelector("#profitRate");
const principalLabel = document.querySelector("#principalLabel");
const profitLabel = document.querySelector("#profitLabel");
const profitRateLabel = document.querySelector("#profitRateLabel");
const targetExtraPanel = document.querySelector("#targetExtraPanel");
const targetCurrentAmountElement = document.querySelector("#targetCurrentAmount");
const resultTitleElement = document.querySelector("#result-title");
const achievementMessageElement = document.querySelector("#achievementMessage");
const monthlyRateLabel = document.querySelector("#monthlyRateLabel");
const chartTitle = document.querySelector("#chart-title");
const chartElement = document.querySelector("#chart");
const chartTooltip = document.querySelector("#chartTooltip");
const targetLegend = document.querySelector("#targetLegend");
const comparisonTitle = document.querySelector("#comparison-title");
const rateComparisonElement = document.querySelector("#rateComparison");
const tableTitle = document.querySelector("#table-title");
const yearlyTableHeader = document.querySelector("#yearlyTableHeader");
const yearlyTable = document.querySelector("#yearlyTable");
const appVersionElement = document.querySelector("#appVersion");
const keypadOverlay = document.querySelector("#keypadOverlay");
const numberPad = document.querySelector("#numberPad");
const numberPadTitle = document.querySelector("#numberPadTitle");
const numberPadDisplay = document.querySelector("#numberPadDisplay");
const numberPadUnit = document.querySelector("#numberPadUnit");
const numberPadMessage = document.querySelector("#numberPadMessage");
const numberPadKeys = document.querySelector("#numberPadKeys");
const numberPadClose = document.querySelector("#numberPadClose");
const numberPadCancel = document.querySelector("#numberPadCancel");
const numberPadApply = document.querySelector("#numberPadApply");

const keypadKeys = {
  money: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "000", "backspace", "clear"],
  decimal: ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "backspace", "clear"],
  integer: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "backspace", "clear"]
};

const keypadTitles = {
  initialAmount: "現在の投資額を入力",
  monthlyAmount: "毎月の積立額を入力",
  annualRate: "想定年利を入力",
  years: "運用年数を入力",
  targetAmount: "目標金額を入力",
  targetInitialAmount: "現在の投資額を入力",
  targetAnnualRate: "想定年利を入力",
  targetYears: "運用年数を入力"
};

let activeMode = "future";
let activePadKey = null;
let padBuffer = "";

const yenFormatter = new Intl.NumberFormat("ja-JP", {
  maximumFractionDigits: 0
});

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function parseNumber(value) {
  return Number(String(value).replace(/,/g, ""));
}

function normalizeValue(key, rawValue) {
  const setting = fieldSettings[key];
  const fallback = defaults[key] ?? targetDefaults[key] ?? 0;
  const numericValue = parseNumber(rawValue);
  const finiteValue = Number.isFinite(numericValue) ? numericValue : fallback;
  const clampedValue = clamp(finiteValue, setting.min, setting.max);
  const steppedValue = Math.round(clampedValue / setting.step) * setting.step;
  return Number(steppedValue.toFixed(setting.decimals));
}

function toPadBuffer(key, rawValue) {
  const setting = fieldSettings[key];
  const numericValue = normalizeValue(key, rawValue);

  if (setting.format === "yen" || setting.decimals === 0) {
    return String(Math.round(numericValue));
  }

  return numericValue.toFixed(setting.decimals);
}

function formatInputValue(key, value) {
  const setting = fieldSettings[key];
  if (setting.format === "yen") {
    return yenFormatter.format(value);
  }
  return value.toFixed(setting.decimals);
}

function syncField(key, rawValue) {
  const value = normalizeValue(key, rawValue);
  fields[key].number.value = formatInputValue(key, value);
  fields[key].range.value = value;
  updatePresetState(key, value);
  return value;
}

function syncRangeOnly(key, rawValue) {
  const value = normalizeValue(key, rawValue);
  fields[key].range.value = value;
  updatePresetState(key, value);
  return value;
}

function updatePresetState(key, value) {
  document.querySelectorAll(`[data-target="${key}"]`).forEach((button) => {
    const presetValue = normalizeValue(key, button.dataset.value);
    button.classList.toggle("is-active", presetValue === value);
  });
}

function isIncompleteInput(value) {
  return value === "" || value === "-" || value === "." || value === "-.";
}

function getFutureInputs() {
  return {
    initialAmount: normalizeValue("initialAmount", fields.initialAmount.number.value),
    monthlyAmount: normalizeValue("monthlyAmount", fields.monthlyAmount.number.value),
    annualRate: normalizeValue("annualRate", fields.annualRate.number.value),
    years: normalizeValue("years", fields.years.number.value)
  };
}

function getTargetInputs() {
  return {
    targetAmount: normalizeValue("targetAmount", fields.targetAmount.number.value),
    initialAmount: normalizeValue("targetInitialAmount", fields.targetInitialAmount.number.value),
    annualRate: normalizeValue("targetAnnualRate", fields.targetAnnualRate.number.value),
    years: normalizeValue("targetYears", fields.targetYears.number.value)
  };
}

function simulate({ initialAmount, monthlyAmount, annualRate, years }) {
  const monthlyRate = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
  const totalMonths = years * 12;
  let balance = initialAmount;
  const yearlyData = [];

  if (years === 0) {
    yearlyData.push({
      year: 0,
      balance,
      principal: initialAmount,
      profit: 0
    });
  }

  for (let month = 1; month <= totalMonths; month += 1) {
    balance = balance * (1 + monthlyRate) + monthlyAmount;

    if (month % 12 === 0) {
      const year = month / 12;
      const principal = initialAmount + monthlyAmount * month;
      yearlyData.push({
        year,
        balance,
        principal,
        profit: balance - principal
      });
    }
  }

  const finalPrincipal = initialAmount + monthlyAmount * totalMonths;

  return {
    monthlyRate,
    futureValue: balance,
    principal: finalPrincipal,
    profit: balance - finalPrincipal,
    yearlyData
  };
}

function calculateRequiredMonthly({ targetAmount, initialAmount, annualRate, years }) {
  const totalMonths = years * 12;
  const monthlyRate = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
  const initialFutureValue = initialAmount * Math.pow(1 + monthlyRate, totalMonths);

  if (targetAmount <= initialAmount || initialFutureValue >= targetAmount) {
    return 0;
  }

  if (totalMonths <= 0) {
    return 0;
  }

  if (monthlyRate === 0) {
    return Math.ceil(Math.max((targetAmount - initialAmount) / totalMonths, 0));
  }

  const accumulationFactor = (Math.pow(1 + monthlyRate, totalMonths) - 1) / monthlyRate;
  if (!Number.isFinite(accumulationFactor) || accumulationFactor <= 0) {
    return 0;
  }

  return Math.ceil(Math.max((targetAmount - initialFutureValue) / accumulationFactor, 0));
}

function formatYen(value) {
  return `${yenFormatter.format(Math.round(value))}円`;
}

function formatApproxManYen(value) {
  return `約${yenFormatter.format(Math.round(value / 10000))}万円`;
}

function formatApproxMonthlyYen(value) {
  const man = value / 10000;
  const formatted = man < 10 && man !== 0 ? man.toFixed(1) : yenFormatter.format(Math.round(man));
  return `約${formatted}万円/月`;
}

function formatDifferenceToTarget(value) {
  return value <= 0 ? "達成" : formatYen(value);
}

function getPadNumericValue() {
  if (padBuffer === "" || padBuffer === ".") {
    return 0;
  }

  const numericValue = Number(padBuffer);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function isPadValueInRange() {
  if (!activePadKey) {
    return true;
  }

  const value = getPadNumericValue();
  const setting = fieldSettings[activePadKey];
  return value >= setting.min && value <= setting.max;
}

function getRangeMessage(key) {
  const setting = fieldSettings[key];
  const min = setting.format === "yen" ? formatYen(setting.min) : `${setting.min}${key.includes("AnnualRate") || key === "annualRate" ? "%" : "年"}`;
  const max = setting.format === "yen" ? formatYen(setting.max) : `${setting.max}${key.includes("AnnualRate") || key === "annualRate" ? "%" : "年"}`;
  return `${min}〜${max}の範囲で入力してください`;
}

function updateNumberPadDisplay() {
  if (!activePadKey) {
    return;
  }

  const setting = fieldSettings[activePadKey];
  const value = getPadNumericValue();

  if (setting.format === "yen") {
    numberPadDisplay.textContent = yenFormatter.format(Math.round(value));
    numberPadUnit.textContent = "円";
  } else if (setting.padType === "decimal") {
    numberPadDisplay.textContent = padBuffer === "" ? "0" : padBuffer;
    numberPadUnit.textContent = "%";
  } else {
    numberPadDisplay.textContent = padBuffer === "" ? "0" : padBuffer;
    numberPadUnit.textContent = "年";
  }

  if (isPadValueInRange()) {
    numberPadMessage.textContent = "決定を押すと反映されます";
    numberPadMessage.classList.remove("is-error");
  } else {
    numberPadMessage.textContent = getRangeMessage(activePadKey);
    numberPadMessage.classList.add("is-error");
  }
}

function renderNumberPadKeys(type) {
  numberPadKeys.textContent = "";

  keypadKeys[type].forEach((keyLabel) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.padKey = keyLabel;
    button.textContent = keyLabel === "backspace" ? "削除" : keyLabel === "clear" ? "クリア" : keyLabel;
    if (keyLabel === "backspace" || keyLabel === "clear") {
      button.className = "number-pad-subkey";
    }
    numberPadKeys.append(button);
  });
}

function openNumberPad(key) {
  if (!fieldSettings[key]) {
    return;
  }

  activePadKey = key;
  padBuffer = toPadBuffer(key, fields[key].number.value);

  numberPadTitle.textContent = keypadTitles[key];
  renderNumberPadKeys(fieldSettings[key].padType);
  updateNumberPadDisplay();

  keypadOverlay.hidden = false;
  numberPad.hidden = false;
  document.body.classList.add("number-pad-open");
}

function closeNumberPad() {
  keypadOverlay.hidden = true;
  numberPad.hidden = true;
  document.body.classList.remove("number-pad-open");
  activePadKey = null;
  padBuffer = "";
}

function appendPadValue(value) {
  if (!activePadKey) {
    return;
  }

  const type = fieldSettings[activePadKey].padType;

  if (value === "backspace") {
    padBuffer = padBuffer.slice(0, -1);
    updateNumberPadDisplay();
    return;
  }

  if (value === "clear") {
    padBuffer = "";
    updateNumberPadDisplay();
    return;
  }

  if (value === "." && type !== "decimal") {
    return;
  }

  if (value === "." && padBuffer.includes(".")) {
    return;
  }

  if (type !== "decimal") {
    padBuffer = `${padBuffer}${value}`.replace(/^0+(?=\d)/, "");
  } else if (value === "." && padBuffer === "") {
    padBuffer = "0.";
  } else {
    padBuffer = `${padBuffer}${value}`;
  }

  updateNumberPadDisplay();
}

function applyNumberPadValue() {
  if (!activePadKey) {
    return;
  }

  if (!isPadValueInRange()) {
    numberPadMessage.textContent = getRangeMessage(activePadKey);
    numberPadMessage.classList.add("is-error");
    return;
  }

  syncField(activePadKey, getPadNumericValue());
  calculateAndRender();
  closeNumberPad();
}

function setProfitClass(element, value) {
  element.className = value >= 0 ? "profit-positive" : "profit-negative";
}

function renderFutureSummary(result, inputs) {
  const profitRate = result.principal > 0 ? (result.profit / result.principal) * 100 : 0;

  document.body.dataset.mode = "future";
  resultTitleElement.textContent = `${inputs.years}年後の予想資産`;
  futureValueElement.textContent = formatYen(result.futureValue);
  futureApproxElement.textContent = formatApproxManYen(result.futureValue);
  achievementMessageElement.textContent = "入力条件をもとに将来の評価額を計算しています";
  principalLabel.textContent = "元本合計";
  profitLabel.textContent = "運用益";
  profitRateLabel.textContent = "運用益率";
  principalElement.textContent = formatYen(result.principal);
  profitElement.textContent = formatYen(result.profit);
  profitRateElement.textContent = `${profitRate.toFixed(1)}%`;
  setProfitClass(profitElement, result.profit);
  setProfitClass(profitRateElement, result.profit);
  targetExtraPanel.classList.remove("is-visible");
  monthlyRateLabel.textContent = `月利 ${(result.monthlyRate * 100).toFixed(3)}%`;
}

function renderTargetSummary(result, inputs, requiredMonthly, message) {
  const profit = result.futureValue - result.principal;

  document.body.dataset.mode = "target";
  resultTitleElement.textContent = "必要な毎月積立額";
  futureValueElement.textContent = formatYen(requiredMonthly);
  futureApproxElement.textContent = formatApproxMonthlyYen(requiredMonthly);
  achievementMessageElement.textContent = message;
  principalLabel.textContent = "目標金額";
  profitLabel.textContent = "投資元本合計";
  profitRateLabel.textContent = "運用益";
  principalElement.textContent = formatYen(inputs.targetAmount);
  profitElement.textContent = formatYen(result.principal);
  profitRateElement.textContent = formatYen(profit);
  targetCurrentAmountElement.textContent = formatYen(inputs.initialAmount);
  targetExtraPanel.classList.add("is-visible");
  setProfitClass(profitElement, result.principal);
  setProfitClass(profitRateElement, profit);
  monthlyRateLabel.textContent = `月利 ${(result.monthlyRate * 100).toFixed(3)}%`;
}

function getChartLabelInterval(yearCount) {
  if (yearCount <= 10) {
    return 1;
  }
  if (yearCount <= 30) {
    return 5;
  }
  return 10;
}

function buildChartPoints(data, valueKey, width, height, padding, maxValue) {
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const divisor = Math.max(data.length - 1, 1);

  return data.map((item, index) => {
    const x = padding.left + (index / divisor) * plotWidth;
    const y = padding.top + plotHeight - (item[valueKey] / maxValue) * plotHeight;
    return { x, y, item };
  });
}

function createSvgElement(name) {
  return document.createElementNS("http://www.w3.org/2000/svg", name);
}

function setAttributes(element, attributes) {
  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, value);
  });
}

function updateChartTooltip(item) {
  if (activeMode === "target") {
    const difference = Math.max((item.targetAmount ?? 0) - item.balance, 0);
    chartTooltip.textContent = `${item.year}年目：元本 ${formatYen(item.principal)} / 評価額 ${formatYen(item.balance)} / 目標まで ${formatDifferenceToTarget(difference)}`;
    return;
  }

  chartTooltip.textContent = `${item.year}年目：元本 ${formatYen(item.principal)} / 評価額 ${formatYen(item.balance)}`;
}

function renderChart(yearlyData, options = {}) {
  chartElement.textContent = "";
  const width = 640;
  const height = 280;
  const padding = { top: 18, right: 16, bottom: 44, left: 18 };
  const targetAmount = options.targetAmount ?? 0;
  const maxValue = Math.max(...yearlyData.map((item) => Math.max(item.balance, item.principal)), targetAmount, 1);
  const labelInterval = getChartLabelInterval(yearlyData.length);
  const principalPoints = buildChartPoints(yearlyData, "principal", width, height, padding, maxValue);
  const valuePoints = buildChartPoints(yearlyData, "balance", width, height, padding, maxValue);
  const svg = createSvgElement("svg");

  setAttributes(svg, {
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
    "aria-label": activeMode === "target" ? "目標金額と元本と評価額の折れ線グラフ" : "元本と評価額の折れ線グラフ"
  });

  [0.25, 0.5, 0.75, 1].forEach((ratio) => {
    const y = padding.top + (height - padding.top - padding.bottom) * (1 - ratio);
    const line = createSvgElement("line");
    setAttributes(line, { x1: padding.left, x2: width - padding.right, y1: y, y2: y, class: "chart-grid-line" });
    svg.append(line);
  });

  if (targetAmount > 0) {
    const plotHeight = height - padding.top - padding.bottom;
    const targetY = padding.top + plotHeight - (targetAmount / maxValue) * plotHeight;
    const targetLine = createSvgElement("line");
    setAttributes(targetLine, {
      x1: padding.left,
      x2: width - padding.right,
      y1: targetY.toFixed(1),
      y2: targetY.toFixed(1),
      class: "target-path"
    });
    svg.append(targetLine);
  }

  [
    { points: principalPoints, className: "principal-path" },
    { points: valuePoints, className: "value-path" }
  ].forEach(({ points, className }) => {
    const path = createSvgElement("polyline");
    setAttributes(path, {
      points: points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" "),
      class: className
    });
    svg.append(path);
  });

  valuePoints.forEach((point) => {
    const item = point.item;
    const shouldLabel = item.year === 0 || item.year === 1 || item.year === yearlyData[yearlyData.length - 1].year || item.year % labelInterval === 0;
    const circle = createSvgElement("circle");
    setAttributes(circle, {
      cx: point.x.toFixed(1),
      cy: point.y.toFixed(1),
      r: shouldLabel ? 5 : 3.5,
      class: "chart-point value-point",
      tabindex: "0"
    });

    const title = createSvgElement("title");
    title.textContent = `${item.year}年目 評価額 ${formatYen(item.balance)} / 元本 ${formatYen(item.principal)}`;
    circle.append(title);
    circle.addEventListener("click", () => updateChartTooltip(item));
    circle.addEventListener("focus", () => updateChartTooltip(item));
    svg.append(circle);

    if (shouldLabel) {
      const label = createSvgElement("text");
      setAttributes(label, {
        x: point.x.toFixed(1),
        y: height - 14,
        "text-anchor": "middle",
        class: "chart-axis-label"
      });
      label.textContent = `${item.year}年`;
      svg.append(label);
    }
  });

  principalPoints.forEach((point) => {
    const item = point.item;
    const shouldShowPoint = item.year === 0 || item.year === 1 || item.year === yearlyData[yearlyData.length - 1].year || item.year % labelInterval === 0;
    if (!shouldShowPoint) {
      return;
    }

    const circle = createSvgElement("circle");
    setAttributes(circle, {
      cx: point.x.toFixed(1),
      cy: point.y.toFixed(1),
      r: 4,
      class: "chart-point principal-point",
      tabindex: "0"
    });

    const title = createSvgElement("title");
    title.textContent = `${item.year}年目 元本 ${formatYen(item.principal)} / 評価額 ${formatYen(item.balance)}`;
    circle.append(title);
    circle.addEventListener("click", () => updateChartTooltip(item));
    circle.addEventListener("focus", () => updateChartTooltip(item));
    svg.append(circle);
  });

  chartElement.append(svg);
  updateChartTooltip(yearlyData[yearlyData.length - 1]);
}

function renderFutureComparison(inputs) {
  rateComparisonElement.textContent = "";
  comparisonTitle.textContent = "年利比較";

  [3, 5, 7].forEach((rate) => {
    const result = simulate({ ...inputs, annualRate: rate });
    const card = document.createElement("div");
    const isCurrentRate = Math.abs(inputs.annualRate - rate) < 0.05;

    card.className = "comparison-card";
    if (isCurrentRate) {
      card.classList.add("is-current");
    }

    card.innerHTML = `
      <span>年利 ${rate.toFixed(0)}%</span>
      <strong>${formatYen(result.futureValue)}</strong>
      <small>${formatApproxManYen(result.futureValue)}</small>
    `;
    rateComparisonElement.append(card);
  });
}

function renderTargetComparison(inputs) {
  rateComparisonElement.textContent = "";
  comparisonTitle.textContent = "年利ごとの必要積立額";

  [3, 5, 7].forEach((rate) => {
    const monthlyAmount = calculateRequiredMonthly({ ...inputs, annualRate: rate });
    const card = document.createElement("div");
    const isCurrentRate = Math.abs(inputs.annualRate - rate) < 0.05;

    card.className = "comparison-card";
    if (isCurrentRate) {
      card.classList.add("is-current");
    }

    card.innerHTML = `
      <span>年利 ${rate.toFixed(0)}%</span>
      <strong>月${formatYen(monthlyAmount)}</strong>
      <small>${formatApproxMonthlyYen(monthlyAmount)}</small>
    `;
    rateComparisonElement.append(card);
  });
}

function renderFutureTable(yearlyData) {
  yearlyTableHeader.innerHTML = `
    <th>年</th>
    <th>評価額</th>
    <th>元本</th>
    <th>運用益</th>
  `;
  yearlyTable.textContent = "";

  yearlyData.forEach((item) => {
    const row = document.createElement("tr");
    const profitClass = item.profit >= 0 ? "profit-positive" : "profit-negative";

    row.innerHTML = `
      <td>${item.year}年目</td>
      <td>${formatYen(item.balance)}</td>
      <td>${formatYen(item.principal)}</td>
      <td class="${profitClass}">${formatYen(item.profit)}</td>
    `;
    yearlyTable.append(row);
  });
}

function renderTargetTable(yearlyData, targetAmount) {
  yearlyTableHeader.innerHTML = `
    <th>年</th>
    <th>元本</th>
    <th>評価額</th>
    <th>目標との差額</th>
  `;
  yearlyTable.textContent = "";

  yearlyData.forEach((item) => {
    const difference = Math.max(targetAmount - item.balance, 0);
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${item.year}年目</td>
      <td>${formatYen(item.principal)}</td>
      <td>${formatYen(item.balance)}</td>
      <td class="${difference <= 0 ? "profit-positive" : ""}">${formatDifferenceToTarget(difference)}</td>
    `;
    yearlyTable.append(row);
  });
}

function getTargetAchievementMessage(inputs, result, requiredMonthly) {
  const totalMonths = inputs.years * 12;
  const initialGrowth = simulate({ initialAmount: inputs.initialAmount, monthlyAmount: 0, annualRate: inputs.annualRate, years: inputs.years }).futureValue;

  if (inputs.initialAmount >= inputs.targetAmount) {
    return "現在の投資額だけで目標金額に届いています";
  }

  if (initialGrowth >= inputs.targetAmount) {
    return "現在の投資額だけで達成見込みです";
  }

  if (totalMonths === 0) {
    return "運用年数0年のため、追加積立では到達できません";
  }

  if (result.futureValue >= inputs.targetAmount) {
    return "この条件なら目標達成できます";
  }

  return requiredMonthly === 0 ? "目標との差額を確認してください" : "必要な毎月積立額を計算しました";
}

function renderFutureMode() {
  const inputs = getFutureInputs();
  const result = simulate(inputs);

  chartTitle.textContent = "資産の推移";
  tableTitle.textContent = "年ごとの推移";
  targetLegend.classList.remove("is-visible");
  renderFutureSummary(result, inputs);
  renderChart(result.yearlyData);
  renderFutureComparison(inputs);
  renderFutureTable(result.yearlyData);
}

function renderTargetMode() {
  const inputs = getTargetInputs();
  const requiredMonthly = calculateRequiredMonthly(inputs);
  const result = simulate({
    initialAmount: inputs.initialAmount,
    monthlyAmount: requiredMonthly,
    annualRate: inputs.annualRate,
    years: inputs.years
  });
  const yearlyData = result.yearlyData.map((item) => ({ ...item, targetAmount: inputs.targetAmount }));
  const message = getTargetAchievementMessage(inputs, result, requiredMonthly);

  chartTitle.textContent = "目標達成までの推移";
  tableTitle.textContent = "年ごとの推移";
  targetLegend.classList.add("is-visible");
  renderTargetSummary(result, inputs, requiredMonthly, message);
  renderChart(yearlyData, { targetAmount: inputs.targetAmount });
  renderTargetComparison(inputs);
  renderTargetTable(yearlyData, inputs.targetAmount);
}

function calculateAndRender() {
  if (activeMode === "target") {
    renderTargetMode();
    return;
  }

  renderFutureMode();
}

function resetForm() {
  const resetValues = activeMode === "target" ? targetDefaults : defaults;
  Object.entries(resetValues).forEach(([key, value]) => {
    syncField(key, value);
  });
  calculateAndRender();
}

function setMode(mode) {
  activeMode = mode;
  modeTabs.forEach((tab) => {
    const isActive = tab.dataset.mode === mode;
    tab.classList.toggle("is-active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  modePanels.forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.modePanel === mode);
  });
  calculateAndRender();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  Object.entries(fields).forEach(([key, field]) => {
    syncField(key, field.number.value);
  });
  calculateAndRender();
});

Object.entries(fields).forEach(([key, field]) => {
  field.number.addEventListener("click", () => {
    openNumberPad(key);
  });

  field.number.addEventListener("input", () => {
    if (isIncompleteInput(field.number.value)) {
      return;
    }
    syncRangeOnly(key, field.number.value);
    calculateAndRender();
  });

  field.number.addEventListener("blur", () => {
    syncField(key, field.number.value);
    calculateAndRender();
  });

  field.number.addEventListener("focusout", () => {
    syncField(key, field.number.value);
    calculateAndRender();
  });

  field.number.addEventListener("change", () => {
    syncField(key, field.number.value);
    calculateAndRender();
  });

  field.number.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      syncField(key, field.number.value);
      calculateAndRender();
      field.number.blur();
    }
  });

  field.range.addEventListener("input", () => {
    syncField(key, field.range.value);
    calculateAndRender();
  });
});

function formatActiveFieldIfLeaving(target) {
  const activeElement = document.activeElement;
  const activeEntry = Object.entries(fields).find(([, field]) => field.number === activeElement);

  if (numberPad && numberPad.contains(target)) {
    return;
  }

  if (!activeEntry || activeElement === target) {
    return;
  }

  const [, activeField] = activeEntry;
  if (activeField.number.contains(target)) {
    return;
  }

  syncField(activeEntry[0], activeField.number.value);
  calculateAndRender();
}

document.addEventListener("pointerdown", (event) => {
  formatActiveFieldIfLeaving(event.target);
});

document.addEventListener("mousedown", (event) => {
  formatActiveFieldIfLeaving(event.target);
});

document.querySelectorAll("[data-target][data-value]").forEach((button) => {
  button.addEventListener("click", () => {
    syncField(button.dataset.target, button.dataset.value);
    calculateAndRender();
  });
});

modeTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    setMode(tab.dataset.mode);
  });
});

resetButton.addEventListener("click", resetForm);

numberPadKeys.addEventListener("click", (event) => {
  const button = event.target.closest("[data-pad-key]");
  if (!button) {
    return;
  }
  appendPadValue(button.dataset.padKey);
});

numberPadApply.addEventListener("click", applyNumberPadValue);
numberPadCancel.addEventListener("click", closeNumberPad);
numberPadClose.addEventListener("click", closeNumberPad);
keypadOverlay.addEventListener("click", closeNumberPad);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && activePadKey) {
    closeNumberPad();
  }
});

Object.entries({ ...defaults, ...targetDefaults }).forEach(([key, value]) => {
  syncField(key, value);
});

if (appVersionElement) {
  appVersionElement.textContent = `つみたてシミュレーター ${APP_VERSION}`;
}

setMode("future");
