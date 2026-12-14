const fmtGBP = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const LITRES_PER_UK_GALLON = 4.54609;

function calcAnnualVED(isEV, listPrice) {
  // 2026/27 DVLA standard VED (£200/yr) + Expensive Car Supplement (£440/yr for 5 yrs if > £50k EV or > £40k ICE)
  const base = 200;
  const threshold = isEV ? 50000 : 40000;
  const luxury = listPrice > threshold ? 440 : 0;
  return base + luxury;
}

function updateEVCalculator() {
  const miles = Math.max(0, Number(document.getElementById('annualMiles').value) || 0);
  const years = Math.max(1, Number(document.getElementById('years').value) || 4);

  const evEff = Math.max(0.5, Number(document.getElementById('evEfficiency').value) || 3.8);
  const homeShare = Math.min(100, Math.max(0, Number(document.getElementById('homeShare').value) || 0)) / 100;
  const homePence = Math.max(0, Number(document.getElementById('homeTariff').value) || 0);
  const pubPence = Math.max(0, Number(document.getElementById('publicTariff').value) || 0);
  const evPrice = Math.max(0, Number(document.getElementById('evPrice').value) || 0);
  const evMaint = Math.max(0, Number(document.getElementById('evMaint').value) || 0);

  const fuelType = document.getElementById('fuelType').value;
  const fuelPence = Math.max(0, Number(document.getElementById('fuelPrice').value) || 0);
  const mpg = Math.max(1, Number(document.getElementById('mpg').value) || 44);
  const icePrice = Math.max(0, Number(document.getElementById('icePrice').value) || 0);
  const iceMaint = Math.max(0, Number(document.getElementById('iceMaint').value) || 0);

  // Include ~8% EV charging cable/inverter losses
  const kwhNeeded = (miles / evEff) * 1.08;
  const blendedPencePerKwh = (homeShare * homePence) + ((1 - homeShare) * pubPence);
  const annualEvEnergy = (kwhNeeded * blendedPencePerKwh) / 100;
  const evPpm = miles > 0 ? (annualEvEnergy * 100) / miles : 0;

  const gallonsNeeded = miles / mpg;
  const litresNeeded = gallonsNeeded * LITRES_PER_UK_GALLON;
  const annualIceFuel = (litresNeeded * fuelPence) / 100;
  const icePpm = miles > 0 ? (annualIceFuel * 100) / miles : 0;

  const annualEvVed = calcAnnualVED(true, evPrice);
  const annualIceVed = calcAnnualVED(false, icePrice);

  const annualEvRunning = annualEvEnergy + evMaint + annualEvVed;
  const annualIceRunning = annualIceFuel + iceMaint + annualIceVed;
  const annualRunningSavings = annualIceRunning - annualEvRunning;

  const priceGap = evPrice - icePrice;
  const totalNetDiff = (annualRunningSavings * years) - priceGap;

  const titleEl = document.getElementById('verdictTitle');
  if (annualRunningSavings >= 0) {
    titleEl.textContent = 'An EV saves ' + fmtGBP.format(annualRunningSavings) + '/yr in running costs';
    titleEl.style.color = 'var(--green)';
  } else {
    titleEl.textContent = 'The ' + fuelType + ' car saves ' + fmtGBP.format(Math.abs(annualRunningSavings)) + '/yr in running costs';
    titleEl.style.color = 'var(--primary)';
  }

  let breakevenText = '';
  if (priceGap > 0 && annualRunningSavings > 0) {
    const yrsToPayback = priceGap / annualRunningSavings;
    breakevenText = ' Upfront price gap of ' + fmtGBP.format(priceGap) + ' breaks even in ' + yrsToPayback.toFixed(1) + ' years.';
  } else if (priceGap <= 0 && annualRunningSavings > 0) {
    breakevenText = ' The EV is cheaper upfront and cheaper to run from day one.';
  }

  document.getElementById('verdictDetail').textContent =
    'Annual energy/fuel: ' + fmtGBP.format(annualEvEnergy) + ' (EV) vs. ' + fmtGBP.format(annualIceFuel) + ' (' + fuelType + ').' + breakevenText;

  document.getElementById('evPpm').textContent = evPpm.toFixed(1) + 'p';
  document.getElementById('icePpm').textContent = icePpm.toFixed(1) + 'p';
  document.getElementById('netHorizonLabel').textContent = years + '-Year Net Savings (Inc. Price)';

  const horizonEl = document.getElementById('netHorizonVal');
  horizonEl.textContent = (totalNetDiff >= 0 ? '+' : '-') + fmtGBP.format(Math.abs(totalNetDiff));
  horizonEl.style.color = totalNetDiff >= 0 ? 'var(--green)' : 'var(--primary)';

  document.getElementById('iceColHeader').textContent = fuelType === 'diesel' ? 'Diesel Car' : 'Petrol Car';

  const rows = [
    { label: 'Annual Fuel / Electricity', ev: annualEvEnergy, ice: annualIceFuel },
    { label: 'Annual Servicing & Tyres', ev: evMaint, ice: iceMaint },
    { label: 'Annual Road Tax (2026/27 VED)', ev: annualEvVed, ice: annualIceVed },
    { label: 'Total Annual Running Cost', ev: annualEvRunning, ice: annualIceRunning, bold: true },
    { label: years + '-Year Running Cost', ev: annualEvRunning * years, ice: annualIceRunning * years },
    { label: 'Vehicle Purchase Price', ev: evPrice, ice: icePrice },
    { label: years + '-Year Total Spend (Running + Car)', ev: (annualEvRunning * years) + evPrice, ice: (annualIceRunning * years) + icePrice, bold: true }
  ];

  const tbody = document.getElementById('breakdownBody');
  tbody.innerHTML = '';

  rows.forEach(function(r) {
    const tr = document.createElement('tr');
    if (r.bold) tr.style.background = '#f8fafc';

    const td1 = document.createElement('td');
    td1.textContent = r.label;
    if (r.bold) td1.style.fontWeight = '700';

    const td2 = document.createElement('td');
    td2.className = 'num';
    td2.textContent = fmtGBP.format(r.ev);

    const td3 = document.createElement('td');
    td3.className = 'num';
    td3.textContent = fmtGBP.format(r.ice);

    const diff = r.ice - r.ev;
    const td4 = document.createElement('td');
    td4.className = 'num ' + (diff >= 0 ? 'win-ev' : 'win-ice');
    td4.textContent = (diff >= 0 ? 'Saves ' : '+') + fmtGBP.format(Math.abs(diff));

    tr.append(td1, td2, td3, td4);
    tbody.appendChild(tr);
  });

  document.getElementById('vedNote').textContent =
    'Includes ~8% EV charging energy loss and 2026/27 DVLA VED (£200 standard rate plus £440/yr Expensive Car Supplement for EVs over £50,000 or petrol/diesel cars over £40,000).';
}

document.getElementById('fuelType').addEventListener('change', function(e) {
  const fuelInput = document.getElementById('fuelPrice');
  const mpgInput = document.getElementById('mpg');
  if (e.target.value === 'diesel') {
    fuelInput.value = '183.0';
    mpgInput.value = '52';
  } else {
    fuelInput.value = '149.4';
    mpgInput.value = '44';
  }
  updateEVCalculator();
});

['annualMiles', 'years', 'evEfficiency', 'homeShare', 'homeTariff', 'publicTariff', 'evPrice', 'evMaint', 'fuelPrice', 'mpg', 'icePrice', 'iceMaint'].forEach(function(id) {
  document.getElementById(id).addEventListener('input', updateEVCalculator);
  document.getElementById(id).addEventListener('change', updateEVCalculator);
});

updateEVCalculator();
