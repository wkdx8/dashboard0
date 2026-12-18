"use strict";

const byId = (id) => document.getElementById(id);
const rows = window.TUITION_ROWS;
const ownership = byId("ownership");
const region = byId("region");
const number = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (value) => number.format(value / 10000);
const signed = (value, formatted) => value > 0 ? "+" + formatted : formatted;
const average = (items, key) => items.reduce((sum, item) => sum + item[key], 0) / items.length;
const make = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

for (const value of ["사립", "공립", "국립", "국립대법인", "특별법국립", "특별법법인"]) {
  ownership.add(new Option(value, value));
}
for (const value of [...new Set(rows.map((row) => row.region))].sort((a, b) => a.localeCompare(b, "ko"))) {
  region.add(new Option(value, value));
}

function metric(id, value, unit, tone = "") {
  const field = byId(id);
  field.className = ("metric " + tone).trim();
  field.replaceChildren(document.createTextNode(value), make("small", "", unit));
}

function showAnnual(before, after) {
  const target = byId("annual-chart");
  target.replaceChildren();
  for (const [year, value] of [["2025년", before], ["2026년", after]]) {
    const row = make("div", "bar-row");
    const track = make("div", "bar");
    track.setAttribute("aria-hidden", "true");
    const fill = make("i");
    fill.style.width = (value / 12000000 * 100) + "%";
    track.append(fill);
    row.append(make("span", "", year), track, make("span", "value", money(value)));
    target.append(row);
  }
  const scale = make("div", "scale");
  scale.setAttribute("aria-hidden", "true");
  scale.append(...["0", "400", "800", "1,200"].map((tick) => make("span", "", tick)));
  target.append(scale);
}

function showDistribution(count, counts) {
  const target = byId("distribution");
  const stack = make("div", "stack");
  stack.setAttribute("aria-hidden", "true");
  const legend = make("div", "legend");
  const groups = [
    ["상승", counts.up, "up-bg", "#73b54f"],
    ["동결", counts.same, "", "#a7a9ad"],
    ["하락", counts.down, "down-bg", "#eb8065"]
  ];
  for (const [label, value, tone, color] of groups) {
    const segment = make("div", "segment " + tone);
    segment.style.width = (value / count * 100) + "%";
    stack.append(segment);
    const item = make("div");
    const name = make("span");
    const dot = make("i", "dot");
    dot.style.backgroundColor = color;
    dot.setAttribute("aria-hidden", "true");
    name.append(dot, document.createTextNode(label));
    item.append(name, make("strong", "", value + "곳"));
    legend.append(item);
  }
  target.replaceChildren(stack, legend);
}

function showTable(items) {
  const tbody = byId("records");
  byId("row-count").textContent = items.length + "곳";
  if (!items.length) {
    const row = make("tr");
    const cell = make("td", "", "선택한 조건에 해당하는 학교·캠퍼스가 없습니다.");
    cell.colSpan = 6;
    row.append(cell);
    tbody.replaceChildren(row);
    return;
  }
  tbody.replaceChildren(...items.map((item) => {
    const rate = (item.after - item.before) / item.before * 100;
    const row = make("tr");
    for (const value of [item.name, item.owner, item.region, money(item.before), money(item.after)]) {
      row.append(make("td", "", value));
    }
    row.append(make("td", rate > 0 ? "up" : rate < 0 ? "down" : "", signed(rate, percent.format(rate)) + "%"));
    return row;
  }));
}

function render() {
  const items = rows.filter((item) => (!ownership.value || item.owner === ownership.value) &&
    (!region.value || item.region === region.value));
  byId("selection").textContent = "비교 대상 " + items.length + "곳";
  showTable(items);
  if (!items.length) {
    for (const id of ["current", "change", "raised"]) metric(id, "—", "");
    for (const id of ["prior", "rate", "share"]) byId(id).textContent = "선택한 조건에 해당하는 자료 없음";
    for (const id of ["annual-chart", "distribution"]) {
      byId(id).replaceChildren(make("p", "empty", "이 조건으로 비교할 수 있는 학교·캠퍼스가 없습니다."));
    }
    return;
  }
  const before = average(items, "before");
  const after = average(items, "after");
  const difference = after - before;
  const rate = difference / before * 100;
  const tone = difference > 0 ? "up" : difference < 0 ? "down" : "";
  const counts = { up: 0, same: 0, down: 0 };
  for (const item of items) counts[item.after > item.before ? "up" : item.after < item.before ? "down" : "same"] += 1;
  metric("current", money(after), "만 원");
  metric("change", signed(difference, money(difference)), "만 원", tone);
  metric("raised", String(counts.up), "곳");
  byId("prior").textContent = "2025년 평균 " + money(before) + "만 원";
  byId("rate").textContent = "2025년 대비 " + signed(rate, percent.format(rate)) + "%";
  byId("share").textContent = "비교 대상의 " + number.format(counts.up / items.length * 100) + "%";
  showAnnual(before, after);
  showDistribution(items.length, counts);
}

ownership.addEventListener("change", render);
region.addEventListener("change", render);
document.querySelector(".filters").addEventListener("reset", () => setTimeout(render, 0));

const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(active) {
  for (const tab of tabs) {
    const selected = tab === active;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    byId(tab.getAttribute("aria-controls")).hidden = !selected;
  }
  if (active.id === "pdf-tab") {
    document.querySelector("video").pause();
    const viewer = byId("pdf-viewer");
    if (!viewer.hasAttribute("src")) viewer.src = byId("pdf-link").href;
  }
}
for (const tab of tabs) {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const target = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs.at(-1) : tabs[1 - tabs.indexOf(tab)];
    selectTab(target);
    target.focus();
  });
}
render();
