/**
 * HEALTHVIS — Health Data Exploration and Visualization Platform
 * script.js — Complete interactive dashboard logic
 * 
 * Architecture:
 *  - Data layer: HEALTH_DATA, TIME_DATA (embedded JSON)
 *  - Filter layer: filteredData(), filteredTime()
 *  - Chart layer: Chart.js + D3.js renderers
 *  - UI layer: nav, filters, table, search, theme
 */

'use strict';

// ============================================================
//  EMBEDDED DATASETS (generated from health_data.json)
// ============================================================

// We'll generate the data inline for portability
const DISEASES = ["Diabetes","Hypertension","COVID-19","Heart Disease","Asthma","Cancer","Stroke","Pneumonia","Tuberculosis","Malaria"];
const REGIONS  = ["North","South","East","West","Central","Northeast","Northwest","Southeast"];
const GENDERS  = ["Male","Female","Other"];
const STATUSES = ["Recovered","Critical","Stable","Deceased","Under Treatment"];
const SEVERITY = ["Mild","Moderate","Severe","Critical"];
const SEV_W    = [0.35, 0.30, 0.22, 0.13];

function seededRand(seed) {
  // Simple LCG seeded random for reproducibility
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; };
}

function generateHealthData() {
  const rand = seededRand(42);
  const ri = (a, b) => Math.floor(rand() * (b - a + 1)) + a;
  const rc = arr => arr[ri(0, arr.length-1)];
  const rwc = (arr, w) => {
    const r = rand();
    let cum = 0;
    for (let i = 0; i < arr.length; i++) { cum += w[i]; if (r < cum) return arr[i]; }
    return arr[arr.length-1];
  };

  const startMs = new Date("2022-01-01").getTime();
  const data = [];
  for (let i = 1; i <= 250; i++) {
    const age = ri(5, 85);
    const sev = rwc(SEVERITY, SEV_W);
    const bpSys = ri(90, 180);
    const bpDia = ri(60, 120);
    const hr = ri(55, 130);
    const admDate = new Date(startMs + ri(0, 700) * 86400000);
    data.push({
      patient_id: `PID${String(i).padStart(4,'0')}`,
      age, gender: rc(GENDERS), disease: rc(DISEASES),
      severity: sev,
      blood_pressure_systolic: bpSys,
      blood_pressure_diastolic: bpDia,
      heart_rate: hr,
      region: rc(REGIONS),
      admission_date: admDate.toISOString().split('T')[0],
      recovery_status: rc(STATUSES),
      mortality_risk: parseFloat((rand() * 0.94 + 0.01).toFixed(2))
    });
  }
  return data;
}

function generateTimeData() {
  const rand = seededRand(99);
  const ri = (a, b) => Math.floor(rand() * (b - a + 1)) + a;
  const data = [];
  for (const year of [2022, 2023, 2024]) {
    for (let m = 1; m <= 12; m++) {
      data.push({
        year, month: m,
        label: `${year}-${String(m).padStart(2,'0')}`,
        covid_cases:       ri(50, 800),
        heart_admissions:  ri(30, 200),
        diabetes_cases:    ri(80, 350),
        pneumonia_cases:   ri(20, 150),
        total_admissions:  ri(200, 1200),
        recoveries:        ri(150, 950),
        deaths:            ri(5, 80),
        avg_heart_rate:    parseFloat((rand() * 20 + 68).toFixed(1)),
        avg_blood_pressure: ri(110, 145)
      });
    }
  }
  return data;
}

const HEALTH_DATA = generateHealthData();
const TIME_DATA   = generateTimeData();

// ============================================================
//  STATE
// ============================================================
const state = {
  dark: true,
  currentSection: 'overview',
  search: '',
  filters: { disease: 'all', region: 'all', gender: 'all', severity: 'all', ageMin: 0, ageMax: 100, year: 'all' },
  sortKey: 'patient_id',
  sortDir: 1,
  page: 1,
  pageSize: 15,
  activeLineMetrics: new Set(['total_admissions']),
  activeTsLines: new Set(['covid_cases','heart_admissions','diabetes_cases']),
};

// Chart instances (to destroy/recreate on filter update)
const CHARTS = {};

// ============================================================
//  FILTERED DATA
// ============================================================
function filteredData() {
  const f = state.filters;
  return HEALTH_DATA.filter(p => {
    if (f.disease !== 'all' && p.disease !== f.disease) return false;
    if (f.region  !== 'all' && p.region  !== f.region)  return false;
    if (f.gender  !== 'all' && p.gender  !== f.gender)  return false;
    if (f.severity!== 'all' && p.severity!== f.severity)return false;
    if (p.age < f.ageMin || p.age > f.ageMax)           return false;
    if (f.year !== 'all' && !p.admission_date.startsWith(f.year)) return false;
    if (state.search) {
      const q = state.search.toLowerCase();
      if (!p.disease.toLowerCase().includes(q) &&
          !p.region.toLowerCase().includes(q)  &&
          !p.patient_id.toLowerCase().includes(q)) return false;
    }
    return true;
  });
}

function filteredTime() {
  const f = state.filters;
  if (f.year === 'all') return TIME_DATA;
  return TIME_DATA.filter(t => String(t.year) === f.year);
}

// ============================================================
//  LOADER
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  const fill = document.getElementById('loaderFill');
  let pct = 0;
  const iv = setInterval(() => {
    pct += Math.random() * 18;
    if (pct > 100) pct = 100;
    fill.style.width = pct + '%';
    if (pct >= 100) {
      clearInterval(iv);
      setTimeout(() => {
        const loader = document.getElementById('loader');
        loader.classList.add('hidden');
        setTimeout(() => { loader.style.display = 'none'; init(); }, 650);
      }, 300);
    }
  }, 100);
});

// ============================================================
//  INIT
// ============================================================
function init() {
  populateFilterDropdowns();
  updateKPIs();
  renderAllCharts();
  renderTable();
}

// ============================================================
//  POPULATE FILTER DROPDOWNS
// ============================================================
function populateFilterDropdowns() {
  const dSel = document.getElementById('diseaseFilter');
  const rSel = document.getElementById('regionFilter');
  [...new Set(HEALTH_DATA.map(p => p.disease))].sort().forEach(d => {
    const o = document.createElement('option'); o.value = d; o.textContent = d; dSel.appendChild(o);
  });
  [...new Set(HEALTH_DATA.map(p => p.region))].sort().forEach(r => {
    const o = document.createElement('option'); o.value = r; o.textContent = r; rSel.appendChild(o);
  });
}

// ============================================================
//  KPI CARDS
// ============================================================
function updateKPIs() {
  const data = filteredData();
  const n = data.length;
  const critical = data.filter(p => p.severity === 'Critical').length;
  const recovered = data.filter(p => p.recovery_status === 'Recovered').length;
  const deceased  = data.filter(p => p.recovery_status === 'Deceased').length;
  const avgAge    = n ? (data.reduce((s,p) => s+p.age, 0) / n).toFixed(1) : 0;
  const regionCounts = {};
  data.forEach(p => { regionCounts[p.region] = (regionCounts[p.region]||0)+1; });
  const topRegion = n ? Object.entries(regionCounts).sort((a,b)=>b[1]-a[1])[0][0] : '—';

  animKPI('kpi-total-val',    n);
  animKPI('kpi-critical-val', critical);
  setKPI('kpi-recovery-val',  n ? ((recovered/n)*100).toFixed(1)+'%' : '—');
  setKPI('kpi-mortality-val', n ? ((deceased/n)*100).toFixed(1)+'%'  : '—');
  setKPI('kpi-age-val',       avgAge);
  setKPI('kpi-region-val',    topRegion);

  document.getElementById('kpi-total-sub').textContent     = `${HEALTH_DATA.length} total in dataset`;
  document.getElementById('kpi-critical-sub').textContent  = `${n ? ((critical/n)*100).toFixed(1) : 0}% of filtered`;
  document.getElementById('kpi-recovery-sub').textContent  = `${recovered} patients recovered`;
  document.getElementById('kpi-mortality-sub').textContent = `${deceased} patients deceased`;
  document.getElementById('kpi-age-sub').textContent       = `Range: ${n?Math.min(...data.map(p=>p.age)):0}–${n?Math.max(...data.map(p=>p.age)):0}`;
  document.getElementById('kpi-region-sub').textContent    = `Count: ${regionCounts[topRegion]||0}`;

  // Flash animation
  document.querySelectorAll('.kpi-card').forEach(c => {
    c.classList.remove('kpi-updating');
    void c.offsetWidth;
    c.classList.add('kpi-updating');
  });
}

function animKPI(id, val) {
  const el = document.getElementById(id);
  const current = parseInt(el.textContent.replace(/[^0-9]/g,'')) || 0;
  const diff = val - current;
  const steps = 20;
  let step = 0;
  const iv = setInterval(() => {
    step++;
    el.textContent = Math.round(current + diff * (step/steps));
    if (step >= steps) clearInterval(iv);
  }, 20);
}

function setKPI(id, val) {
  document.getElementById(id).textContent = val;
}

// ============================================================
//  CHART HELPERS
// ============================================================
function destroyChart(id) {
  if (CHARTS[id]) { CHARTS[id].destroy(); delete CHARTS[id]; }
}

function makeGradient(ctx, colorTop, colorBot) {
  const g = ctx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, colorTop);
  g.addColorStop(1, colorBot);
  return g;
}

const PALETTE = {
  cyan:   '#00d4ff', blue:   '#0088ff', purple: '#7c3aed',
  teal:   '#06b6d4', green:  '#00e676', yellow: '#ffd600',
  orange: '#ff8c00', red:    '#ff3b5c', pink:   '#f06292',
  indigo: '#6366f1', lime:   '#84cc16', sky:    '#38bdf8'
};
const PAL_LIST = Object.values(PALETTE);

const SEV_COLORS = { Mild:'#00e676', Moderate:'#ffd600', Severe:'#ff8c00', Critical:'#ff3b5c' };

const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: true,
  plugins: {
    legend: {
      labels: { color: '#7fb3d3', font: { family: 'JetBrains Mono', size: 11 }, boxWidth: 12 }
    },
    tooltip: {
      backgroundColor: 'rgba(10,22,48,0.95)',
      titleColor: '#00d4ff', bodyColor: '#e8f4ff',
      borderColor: 'rgba(0,212,255,0.2)', borderWidth: 1,
      titleFont: { family: 'JetBrains Mono', size: 11 },
      bodyFont: { family: 'JetBrains Mono', size: 10 },
      padding: 10
    }
  },
  animation: { duration: 600, easing: 'easeInOutQuart' }
};

function chartOptions(overrides={}) {
  return Object.assign({}, CHART_DEFAULTS, overrides);
}

// ============================================================
//  1. LINE CHART — Admissions over time
// ============================================================
function renderLineChart() {
  destroyChart('lineChart');
  const tdata = filteredTime();
  const labels = tdata.map(t => t.label);
  const metrics = {
    total_admissions: { label: 'Total Admissions', color: PALETTE.cyan },
    recoveries:       { label: 'Recoveries',        color: PALETTE.green },
    deaths:           { label: 'Deaths',             color: PALETTE.red }
  };

  const datasets = Object.entries(metrics)
    .filter(([k]) => state.activeLineMetrics.has(k))
    .map(([k, m]) => ({
      label: m.label,
      data: tdata.map(t => t[k]),
      borderColor: m.color,
      backgroundColor: m.color + '18',
      borderWidth: 2,
      pointRadius: 3,
      pointHoverRadius: 6,
      tension: 0.4,
      fill: false
    }));

  const ctx = document.getElementById('lineChart').getContext('2d');
  CHARTS.lineChart = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: chartOptions({
      scales: {
        x: { grid: { color: 'rgba(0,212,255,0.04)' }, ticks: { color: '#7fb3d3', font: { family: 'JetBrains Mono', size: 9 }, maxRotation: 45 } },
        y: { grid: { color: 'rgba(0,212,255,0.06)' }, ticks: { color: '#7fb3d3', font: { family: 'JetBrains Mono', size: 10 } } }
      }
    })
  });
}

// ============================================================
//  2. PIE CHART — Disease distribution
// ============================================================
function renderPieChart() {
  destroyChart('pieChart');
  const data = filteredData();
  const counts = {};
  data.forEach(p => { counts[p.disease] = (counts[p.disease]||0)+1; });
  const sorted = Object.entries(counts).sort((a,b)=>b[1]-a[1]);

  const ctx = document.getElementById('pieChart').getContext('2d');
  CHARTS.pieChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: sorted.map(e=>e[0]),
      datasets: [{ data: sorted.map(e=>e[1]), backgroundColor: PAL_LIST.slice(0, sorted.length), borderColor: '#050b14', borderWidth: 2, hoverOffset: 8 }]
    },
    options: chartOptions({ cutout: '50%', plugins: { ...CHART_DEFAULTS.plugins, tooltip: { ...CHART_DEFAULTS.plugins.tooltip, callbacks: {
      label: ctx => ` ${ctx.label}: ${ctx.parsed} (${((ctx.parsed/data.length)*100).toFixed(1)}%)`
    }}}, animation: { animateRotate: true, duration: 700 } })
  });
}

// ============================================================
//  3. AREA CHART — Population health trends
// ============================================================
function renderAreaChart() {
  destroyChart('areaChart');
  const tdata = filteredTime();
  const ctx = document.getElementById('areaChart').getContext('2d');

  CHARTS.areaChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: tdata.map(t=>t.label),
      datasets: [
        {
          label: 'Total Admissions',
          data: tdata.map(t=>t.total_admissions),
          borderColor: PALETTE.cyan,
          backgroundColor: makeGradient(ctx, PALETTE.cyan+'55', PALETTE.cyan+'00'),
          fill: true, tension: 0.4, borderWidth: 2, pointRadius: 2
        },
        {
          label: 'Recoveries',
          data: tdata.map(t=>t.recoveries),
          borderColor: PALETTE.green,
          backgroundColor: makeGradient(ctx, PALETTE.green+'55', PALETTE.green+'00'),
          fill: true, tension: 0.4, borderWidth: 2, pointRadius: 2
        }
      ]
    },
    options: chartOptions({
      scales: {
        x: { grid: { color: 'rgba(0,212,255,0.04)' }, ticks: { color: '#7fb3d3', font: { family:'JetBrains Mono', size:9 }, maxRotation:45 } },
        y: { grid: { color: 'rgba(0,212,255,0.06)' }, ticks: { color: '#7fb3d3', font: { family:'JetBrains Mono', size:10 } } }
      }
    })
  });
}

// ============================================================
//  4. COXCOMB / POLAR AREA CHART (D3) — Severity by Region
// ============================================================
function renderCoxcomb(containerId, data, label='Region') {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';

  const W = container.clientWidth  || 340;
  const H = container.clientHeight || 280;
  const R = Math.min(W, H) / 2 - 40;
  const cx = W/2, cy = H/2;

  const sevKeys   = ['Mild','Moderate','Severe','Critical'];
  const sevColors = [SEV_COLORS.Mild, SEV_COLORS.Moderate, SEV_COLORS.Severe, SEV_COLORS.Critical];

  // Group by disease, count severity
  const groups = {};
  data.forEach(p => {
    if (!groups[p.disease]) groups[p.disease] = { Mild:0, Moderate:0, Severe:0, Critical:0 };
    groups[p.disease][p.severity]++;
  });
  const diseaseList = Object.keys(groups).slice(0, 10);
  const N = diseaseList.length;
  if (N === 0) { container.innerHTML = '<div style="color:#3d6080;text-align:center;padding-top:80px;font-family:JetBrains Mono;font-size:.75rem;">No data</div>'; return; }

  const angleSlice = (Math.PI * 2) / N;
  const maxCount   = d3.max(diseaseList, d => d3.sum(sevKeys, k => groups[d][k]));
  const rScale     = d3.scaleLinear().domain([0, maxCount]).range([0, R]);

  const svg = d3.select(container).append('svg')
    .attr('width', W).attr('height', H)
    .attr('viewBox', `0 0 ${W} ${H}`);

  // Background rings
  const ringGs = [0.25,0.5,0.75,1.0];
  ringGs.forEach(f => {
    svg.append('circle').attr('cx',cx).attr('cy',cy).attr('r', R*f)
       .attr('fill','none').attr('stroke','rgba(0,212,255,0.06)').attr('stroke-width',1);
  });

  // Spoke lines
  diseaseList.forEach((_, i) => {
    const angle = i * angleSlice - Math.PI/2;
    svg.append('line')
       .attr('x1',cx).attr('y1',cy)
       .attr('x2', cx + R*Math.cos(angle))
       .attr('y2', cy + R*Math.sin(angle))
       .attr('stroke','rgba(0,212,255,0.08)').attr('stroke-width',1);
  });

  // Draw coxcomb petals for each severity level (stacked)
  const tooltip = document.getElementById('customTooltip');

  diseaseList.forEach((dis, i) => {
    const startAngle = i * angleSlice - Math.PI/2;
    const endAngle   = startAngle + angleSlice * 0.88;
    let cumRadius = 0;

    sevKeys.forEach((sev, si) => {
      const count = groups[dis][sev];
      if (count === 0) return;
      const r = rScale(cumRadius + count);
      const r0 = rScale(cumRadius);

      const arcGen = d3.arc()
        .innerRadius(r0).outerRadius(r)
        .startAngle(startAngle + Math.PI/2).endAngle(endAngle + Math.PI/2)
        .padAngle(0.02).cornerRadius(2);

      svg.append('path')
        .datum({ dis, sev, count })
        .attr('class','coxcomb-path')
        .attr('d', arcGen)
        .attr('transform', `translate(${cx},${cy})`)
        .attr('fill', sevColors[si])
        .attr('fill-opacity', 0.82)
        .attr('stroke', '#050b14').attr('stroke-width', 0.5)
        .on('mouseover', function(event, d) {
          tooltip.innerHTML = `<b>${d.dis}</b><br>${d.sev}: ${d.count} patients`;
          tooltip.classList.add('visible');
        })
        .on('mousemove', function(event) {
          tooltip.style.left = (event.clientX + 14) + 'px';
          tooltip.style.top  = (event.clientY - 10) + 'px';
        })
        .on('mouseout', function() { tooltip.classList.remove('visible'); });

      cumRadius += count;
    });

    // Label
    const labelAngle = startAngle + angleSlice * 0.44;
    const labelR = R + 18;
    svg.append('text')
       .attr('x', cx + labelR * Math.cos(labelAngle))
       .attr('y', cy + labelR * Math.sin(labelAngle))
       .attr('text-anchor', 'middle')
       .attr('dominant-baseline', 'central')
       .attr('fill', '#7fb3d3')
       .attr('font-size', '9px')
       .attr('font-family', 'JetBrains Mono')
       .text(dis.length > 12 ? dis.slice(0,10)+'…' : dis);
  });

  // Legend
  const legendG = svg.append('g').attr('transform', `translate(8, ${H-55})`);
  sevKeys.forEach((sev, i) => {
    legendG.append('rect').attr('x',0).attr('y', i*13).attr('width',9).attr('height',9)
           .attr('fill', sevColors[i]).attr('rx',2);
    legendG.append('text').attr('x',14).attr('y', i*13+8)
           .attr('fill','#7fb3d3').attr('font-size','9px').attr('font-family','JetBrains Mono')
           .text(sev);
  });
}

// ============================================================
//  5. GENDER PIE
// ============================================================
function renderGenderPie() {
  destroyChart('genderPieChart');
  const data = filteredData();
  const counts = { Male:0, Female:0, Other:0 };
  data.forEach(p => { counts[p.gender] = (counts[p.gender]||0)+1; });

  const ctx = document.getElementById('genderPieChart').getContext('2d');
  CHARTS.genderPieChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: Object.keys(counts),
      datasets: [{ data: Object.values(counts), backgroundColor: [PALETTE.blue, PALETTE.pink, PALETTE.teal], borderColor:'#050b14', borderWidth:2, hoverOffset:8 }]
    },
    options: chartOptions()
  });
}

// ============================================================
//  6. AGE GROUP BAR
// ============================================================
function renderAgeBar() {
  destroyChart('ageBarChart');
  const data = filteredData();
  const groups = { '0–14':0, '15–29':0, '30–44':0, '45–59':0, '60–74':0, '75+':0 };
  data.forEach(p => {
    if      (p.age < 15) groups['0–14']++;
    else if (p.age < 30) groups['15–29']++;
    else if (p.age < 45) groups['30–44']++;
    else if (p.age < 60) groups['45–59']++;
    else if (p.age < 75) groups['60–74']++;
    else                  groups['75+']++;
  });

  const ctx = document.getElementById('ageBarChart').getContext('2d');
  CHARTS.ageBarChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: Object.keys(groups),
      datasets: [{
        label: 'Patients',
        data: Object.values(groups),
        backgroundColor: PAL_LIST.slice(0,6).map(c=>c+'bb'),
        borderColor: PAL_LIST.slice(0,6),
        borderWidth: 1, borderRadius: 4
      }]
    },
    options: chartOptions({
      scales: {
        x: { grid:{color:'rgba(0,212,255,0.04)'}, ticks:{color:'#7fb3d3', font:{family:'JetBrains Mono',size:10}} },
        y: { grid:{color:'rgba(0,212,255,0.06)'}, ticks:{color:'#7fb3d3', font:{family:'JetBrains Mono',size:10}} }
      }, plugins: { ...CHART_DEFAULTS.plugins, legend:{display:false} }
    })
  });
}

// ============================================================
//  7. DISEASE BY GENDER GROUPED BAR
// ============================================================
function renderGenderDiseaseBar() {
  destroyChart('genderDiseaseBar');
  const data = filteredData();
  const diseaseCounts = {};
  data.forEach(p => {
    if (!diseaseCounts[p.disease]) diseaseCounts[p.disease] = {Male:0, Female:0, Other:0};
    diseaseCounts[p.disease][p.gender]++;
  });
  const diseases = Object.keys(diseaseCounts).sort();

  const ctx = document.getElementById('genderDiseaseBar').getContext('2d');
  CHARTS.genderDiseaseBar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: diseases,
      datasets: [
        { label:'Male',   data: diseases.map(d=>diseaseCounts[d].Male),   backgroundColor: PALETTE.blue+'cc',   borderRadius:3 },
        { label:'Female', data: diseases.map(d=>diseaseCounts[d].Female), backgroundColor: PALETTE.pink+'cc',   borderRadius:3 },
        { label:'Other',  data: diseases.map(d=>diseaseCounts[d].Other),  backgroundColor: PALETTE.teal+'cc',   borderRadius:3 }
      ]
    },
    options: chartOptions({
      scales: {
        x: { grid:{color:'rgba(0,212,255,0.04)'}, ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:9},maxRotation:30} },
        y: { grid:{color:'rgba(0,212,255,0.06)'}, ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:10}} }
      }
    })
  });
}

// ============================================================
//  8. REGION DOUGHNUT
// ============================================================
function renderRegionDoughnut() {
  destroyChart('regionDoughnut');
  const data = filteredData();
  const counts = {};
  data.forEach(p => { counts[p.region] = (counts[p.region]||0)+1; });
  const sorted = Object.entries(counts).sort((a,b)=>b[1]-a[1]);

  const ctx = document.getElementById('regionDoughnut').getContext('2d');
  CHARTS.regionDoughnut = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: sorted.map(e=>e[0]),
      datasets: [{ data: sorted.map(e=>e[1]), backgroundColor: PAL_LIST, borderColor:'#050b14', borderWidth:2, hoverOffset:8 }]
    },
    options: chartOptions({ cutout:'55%' })
  });
}

// ============================================================
//  9. MULTI-LINE TREND (Trends section)
// ============================================================
function renderMultiLineChart() {
  destroyChart('multiLineChart');
  const tdata = filteredTime();
  const metricConfig = {
    covid_cases:      { label:'COVID-19',   color: PALETTE.red },
    heart_admissions: { label:'Heart',      color: PALETTE.orange },
    diabetes_cases:   { label:'Diabetes',   color: PALETTE.yellow },
    pneumonia_cases:  { label:'Pneumonia',  color: PALETTE.purple }
  };

  const datasets = Object.entries(metricConfig)
    .filter(([k]) => state.activeTsLines.has(k))
    .map(([k,m]) => ({
      label: m.label, data: tdata.map(t=>t[k]),
      borderColor: m.color, backgroundColor: m.color+'18',
      borderWidth: 2, tension: 0.4, pointRadius: 3, pointHoverRadius: 6
    }));

  const ctx = document.getElementById('multiLineChart').getContext('2d');
  CHARTS.multiLineChart = new Chart(ctx, {
    type: 'line',
    data: { labels: tdata.map(t=>t.label), datasets },
    options: chartOptions({
      scales: {
        x: { grid:{color:'rgba(0,212,255,0.04)'}, ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:9},maxRotation:45} },
        y: { grid:{color:'rgba(0,212,255,0.06)'}, ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:10}} }
      }
    })
  });
}

// ============================================================
//  10. STACKED AREA — Recovery vs Mortality
// ============================================================
function renderStackedArea() {
  destroyChart('stackedAreaChart');
  const tdata = filteredTime();
  const ctx = document.getElementById('stackedAreaChart').getContext('2d');

  CHARTS.stackedAreaChart = new Chart(ctx, {
    type:'line',
    data:{
      labels: tdata.map(t=>t.label),
      datasets:[
        {
          label:'Recoveries', data: tdata.map(t=>t.recoveries),
          borderColor: PALETTE.green, backgroundColor: makeGradient(ctx,PALETTE.green+'88', PALETTE.green+'11'),
          fill:true, tension:0.4, borderWidth:2, pointRadius:2
        },
        {
          label:'Deaths', data: tdata.map(t=>t.deaths),
          borderColor: PALETTE.red, backgroundColor: makeGradient(ctx,PALETTE.red+'88', PALETTE.red+'11'),
          fill:true, tension:0.4, borderWidth:2, pointRadius:2
        }
      ]
    },
    options: chartOptions({
      scales:{
        x:{grid:{color:'rgba(0,212,255,0.04)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:9},maxRotation:45}},
        y:{stacked:true,grid:{color:'rgba(0,212,255,0.06)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:10}}}
      }
    })
  });
}

// ============================================================
//  11. BLOOD PRESSURE LINE
// ============================================================
function renderBPChart() {
  destroyChart('bpChart');
  const tdata = filteredTime();
  const ctx = document.getElementById('bpChart').getContext('2d');
  CHARTS.bpChart = new Chart(ctx, {
    type:'line',
    data:{
      labels: tdata.map(t=>t.label),
      datasets:[{
        label:'Avg Systolic BP', data: tdata.map(t=>t.avg_blood_pressure),
        borderColor: PALETTE.orange, backgroundColor: PALETTE.orange+'22',
        fill:true, tension:0.4, borderWidth:2, pointRadius:3
      }]
    },
    options: chartOptions({
      scales:{
        x:{grid:{color:'rgba(0,212,255,0.04)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:9},maxRotation:45}},
        y:{grid:{color:'rgba(0,212,255,0.06)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:10}},suggestedMin:100}
      }
    })
  });
}

// ============================================================
//  12. SEVERITY STACKED BAR (by disease)
// ============================================================
function renderSeverityStackedBar() {
  destroyChart('severityStackedBar');
  const data = filteredData();
  const diseases = [...new Set(data.map(p=>p.disease))].sort();
  const sevKeys = ['Mild','Moderate','Severe','Critical'];

  const ctx = document.getElementById('severityStackedBar').getContext('2d');
  CHARTS.severityStackedBar = new Chart(ctx, {
    type:'bar',
    data:{
      labels: diseases,
      datasets: sevKeys.map(sev => ({
        label: sev,
        data: diseases.map(d => data.filter(p=>p.disease===d && p.severity===sev).length),
        backgroundColor: SEV_COLORS[sev]+'cc',
        borderRadius:3
      }))
    },
    options: chartOptions({
      scales:{
        x:{stacked:true,grid:{color:'rgba(0,212,255,0.04)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:9},maxRotation:30}},
        y:{stacked:true,grid:{color:'rgba(0,212,255,0.06)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:10}}}
      }
    })
  });
}

// ============================================================
//  13. MORTALITY RISK HISTOGRAM
// ============================================================
function renderRiskHistogram() {
  destroyChart('riskHistogram');
  const data = filteredData();
  const bins = Array(10).fill(0);
  data.forEach(p => {
    const idx = Math.min(Math.floor(p.mortality_risk * 10), 9);
    bins[idx]++;
  });
  const labels = bins.map((_, i) => `${i*10}–${(i+1)*10}%`);

  const ctx = document.getElementById('riskHistogram').getContext('2d');
  CHARTS.riskHistogram = new Chart(ctx, {
    type:'bar',
    data:{
      labels,
      datasets:[{
        label:'Patients',
        data: bins,
        backgroundColor: bins.map((_,i) => {
          const pct = i/9;
          if (pct < 0.33) return SEV_COLORS.Mild+'cc';
          if (pct < 0.66) return SEV_COLORS.Moderate+'cc';
          if (pct < 0.85) return SEV_COLORS.Severe+'cc';
          return SEV_COLORS.Critical+'cc';
        }),
        borderRadius:4, barPercentage:0.95, categoryPercentage:0.95
      }]
    },
    options: chartOptions({
      plugins:{...CHART_DEFAULTS.plugins,legend:{display:false}},
      scales:{
        x:{grid:{color:'rgba(0,212,255,0.04)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:8}}},
        y:{grid:{color:'rgba(0,212,255,0.06)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:10}}}
      }
    })
  });
}

// ============================================================
//  14. SCATTER — BP vs Heart Rate
// ============================================================
function renderScatter() {
  destroyChart('scatterChart');
  const data = filteredData();
  const sevKeys = ['Mild','Moderate','Severe','Critical'];

  const ctx = document.getElementById('scatterChart').getContext('2d');
  CHARTS.scatterChart = new Chart(ctx, {
    type:'scatter',
    data:{
      datasets: sevKeys.map(sev => ({
        label: sev,
        data: data.filter(p=>p.severity===sev).map(p=>({ x: p.blood_pressure_systolic, y: p.heart_rate })),
        backgroundColor: SEV_COLORS[sev]+'88',
        borderColor: SEV_COLORS[sev],
        borderWidth:1, pointRadius:4, pointHoverRadius:7
      }))
    },
    options: chartOptions({
      scales:{
        x:{title:{display:true,text:'Systolic BP (mmHg)',color:'#7fb3d3',font:{family:'JetBrains Mono',size:10}},
           grid:{color:'rgba(0,212,255,0.04)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:9}}},
        y:{title:{display:true,text:'Heart Rate (bpm)',color:'#7fb3d3',font:{family:'JetBrains Mono',size:10}},
           grid:{color:'rgba(0,212,255,0.06)'},ticks:{color:'#7fb3d3',font:{family:'JetBrains Mono',size:9}}}
      }
    })
  });
}

// ============================================================
//  RENDER ALL CHARTS
// ============================================================
function renderAllCharts() {
  renderLineChart();
  renderPieChart();
  renderAreaChart();
  renderCoxcomb('coxcombChart', filteredData());
  renderGenderPie();
  renderAgeBar();
  renderGenderDiseaseBar();
  renderRegionDoughnut();
  renderMultiLineChart();
  renderStackedArea();
  renderBPChart();
  renderSeverityStackedBar();
  renderCoxcomb('coxcombLarge', filteredData());
  renderRiskHistogram();
  renderScatter();
}

// ============================================================
//  TABLE / EXPLORER
// ============================================================
let tableSortKey = 'patient_id', tableSortDir = 1;

function renderTable() {
  const data = filteredData();
  document.getElementById('explorerStats').textContent = `Showing ${data.length} of ${HEALTH_DATA.length} records`;

  // Sort
  const sorted = [...data].sort((a,b) => {
    const va = a[tableSortKey], vb = b[tableSortKey];
    if (typeof va === 'number') return (va - vb) * tableSortDir;
    return String(va).localeCompare(String(vb)) * tableSortDir;
  });

  // Paginate
  const totalPages = Math.ceil(sorted.length / state.pageSize);
  state.page = Math.max(1, Math.min(state.page, totalPages));
  const slice = sorted.slice((state.page-1)*state.pageSize, state.page*state.pageSize);

  // Render rows
  const tbody = document.getElementById('tableBody');
  tbody.innerHTML = slice.map(p => `
    <tr>
      <td><span style="color:var(--accent-cyan)">${p.patient_id}</span></td>
      <td>${p.age}</td>
      <td>${p.gender}</td>
      <td>${p.disease}</td>
      <td><span class="badge badge-${p.severity.toLowerCase()}">${p.severity}</span></td>
      <td>${p.region}</td>
      <td>${p.heart_rate} <span style="color:var(--text-muted)">bpm</span></td>
      <td>${p.blood_pressure_systolic}/${p.blood_pressure_diastolic}</td>
      <td><span class="badge ${statusBadgeClass(p.recovery_status)}">${p.recovery_status}</span></td>
      <td style="color:var(--text-muted)">${p.admission_date}</td>
    </tr>
  `).join('');

  // Pagination
  const pg = document.getElementById('pagination');
  pg.innerHTML = '';
  for (let i = 1; i <= totalPages; i++) {
    const btn = document.createElement('button');
    btn.className = 'page-btn' + (i===state.page?' active':'');
    btn.textContent = i;
    btn.onclick = () => { state.page = i; renderTable(); };
    pg.appendChild(btn);
  }
}

function statusBadgeClass(status) {
  const map = { Recovered:'badge-recovered', Critical:'badge-critical-status', Stable:'badge-stable', Deceased:'badge-deceased', 'Under Treatment':'badge-treatment' };
  return map[status] || '';
}

function sortTable(key) {
  if (tableSortKey === key) tableSortDir *= -1;
  else { tableSortKey = key; tableSortDir = 1; }
  state.page = 1;
  renderTable();
}

// ============================================================
//  FILTERS & SEARCH
// ============================================================
function applyFilters() {
  state.filters.disease  = document.getElementById('diseaseFilter').value;
  state.filters.region   = document.getElementById('regionFilter').value;
  state.filters.gender   = document.getElementById('genderFilter').value;
  state.filters.severity = document.getElementById('severityFilter').value;
  state.filters.ageMin   = parseInt(document.getElementById('ageMin').value);
  state.filters.ageMax   = parseInt(document.getElementById('ageMax').value);
  state.filters.year     = document.getElementById('yearFilter').value;
  state.page = 1;

  updateKPIs();
  renderAllCharts();
  renderTable();
}

function resetFilters() {
  document.getElementById('diseaseFilter').value = 'all';
  document.getElementById('regionFilter').value  = 'all';
  document.getElementById('genderFilter').value  = 'all';
  document.getElementById('severityFilter').value= 'all';
  document.getElementById('ageMin').value        = 0;
  document.getElementById('ageMax').value        = 100;
  document.getElementById('yearFilter').value    = 'all';
  document.getElementById('searchInput').value   = '';
  state.search = '';
  updateAgeLabel();
  applyFilters();
}

function updateAgeLabel() {
  const min = document.getElementById('ageMin').value;
  const max = document.getElementById('ageMax').value;
  document.getElementById('ageLabel').textContent = `${min} – ${max}`;
}

function handleSearch(val) {
  state.search = val.trim();
  state.page = 1;
  updateKPIs();
  renderAllCharts();
  renderTable();
}

// ============================================================
//  NAVIGATION
// ============================================================
const SECTION_TITLES = {
  overview:     'Overview Dashboard',
  demographics: 'Patient Demographics',
  trends:       'Health Trends',
  severity:     'Severity Analysis',
  explorer:     'Patient Data Explorer'
};

function navigateTo(section, el) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('section-' + section).classList.add('active');
  if (el) el.classList.add('active');
  document.getElementById('pageTitle').textContent = SECTION_TITLES[section] || section;
  state.currentSection = section;
  // Close sidebar on mobile after navigation
  if (window.innerWidth < 900) {
    document.getElementById('sidebar').classList.remove('open');
  }
  // Re-render D3 charts that depend on container size
  setTimeout(() => {
    if (section === 'overview')  renderCoxcomb('coxcombChart', filteredData());
    if (section === 'severity')  renderCoxcomb('coxcombLarge', filteredData());
  }, 50);
}

// ============================================================
//  LINE TOGGLE BUTTONS
// ============================================================
function toggleLineMetric(btn) {
  const metric = btn.dataset.metric;
  if (state.activeLineMetrics.has(metric)) {
    if (state.activeLineMetrics.size > 1) {
      state.activeLineMetrics.delete(metric);
      btn.classList.remove('active');
    }
  } else {
    state.activeLineMetrics.add(metric);
    btn.classList.add('active');
  }
  renderLineChart();
}

function toggleTsLine(btn) {
  const metric = btn.dataset.ts;
  if (state.activeTsLines.has(metric)) {
    if (state.activeTsLines.size > 1) {
      state.activeTsLines.delete(metric);
      btn.classList.remove('active');
    }
  } else {
    state.activeTsLines.add(metric);
    btn.classList.add('active');
  }
  renderMultiLineChart();
}

// ============================================================
//  DARK / LIGHT THEME
// ============================================================
function toggleTheme() {
  state.dark = !state.dark;
  document.body.classList.toggle('dark-mode',  state.dark);
  document.body.classList.toggle('light-mode', !state.dark);
  document.getElementById('themeToggle').textContent = state.dark ? '◑' : '◐';
}

// ============================================================
//  SIDEBAR TOGGLE (mobile)
// ============================================================
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ============================================================
//  EXPORT CHARTS
// ============================================================
function exportCharts() {
  const canvases = document.querySelectorAll('canvas');
  canvases.forEach((canvas, i) => {
    const id = canvas.id || `chart_${i}`;
    const link = document.createElement('a');
    link.download = `healthvis_${id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  });
}

// ============================================================
//  RESPONSIVE RESIZE — re-render D3 coxcombs
// ============================================================
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (state.currentSection === 'overview') renderCoxcomb('coxcombChart', filteredData());
    if (state.currentSection === 'severity') renderCoxcomb('coxcombLarge', filteredData());
  }, 200);
});
