const fmtGBP = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 });

function getSlices(price, bands) {
  const out = [];
  for (const b of bands) {
    if (price > b.min) {
      const taxable = Math.min(price, b.max) - b.min;
      const tax = taxable * b.rate;
      const label = b.max === Infinity ? 'Over ' + fmtGBP.format(b.min) : fmtGBP.format(b.min + (b.min === 0 ? 0 : 1)) + ' to ' + fmtGBP.format(b.max);
      out.push({ label: label, rate: (b.rate * 100).toFixed(1).replace(/\.0$/, '') + '%', taxable: taxable, tax: tax });
    }
  }
  return out;
}

function calculateTax() {
  const region = document.getElementById('region').value;
  const propType = document.getElementById('propType').value;
  const price = Math.max(0, Number(document.getElementById('price').value) || 0);
  const buyerType = document.getElementById('buyerType').value;
  const nonResident = document.getElementById('nonResident').checked;

  const isRes = propType === 'residential';
  document.getElementById('buyerTypeWrapper').style.display = isRes ? 'block' : 'none';
  document.getElementById('nonResidentWrapper').style.display = (isRes && region === 'england') ? 'block' : 'none';

  let rows = [];
  let note = '';

  if (region === 'scotland') {
    document.getElementById('taxName').textContent = 'Total Scottish LBTT Payable';
    if (!isRes) {
      rows = getSlices(price, [{ min: 0, max: 150000, rate: 0 }, { min: 150000, max: 250000, rate: 0.01 }, { min: 250000, max: Infinity, rate: 0.05 }]);
      note = 'Non-residential Scottish LBTT applies to commercial premises, land, and mixed-use properties.';
    } else {
      const nilCap = buyerType === 'ftb' ? 175000 : 145000;
      rows = getSlices(price, [{ min: 0, max: nilCap, rate: 0 }, { min: nilCap, max: 250000, rate: 0.02 }, { min: 250000, max: 325000, rate: 0.05 }, { min: 325000, max: 750000, rate: 0.10 }, { min: 750000, max: Infinity, rate: 0.12 }]);
      if (buyerType === 'ftb') note = 'First-Time Buyer relief raises the nil-rate band to \u00A3175,000 (saving up to \u00A3600).';
      if (buyerType === 'additional') {
        if (price >= 40000) {
          rows.push({ label: 'Additional Dwelling Supplement (ADS)', rate: '8%', taxable: price, tax: price * 0.08 });
          note = 'ADS is charged at a flat 8% on the full purchase price for additional dwellings of \u00A340,000 or more.';
        } else {
          note = 'Purchases under \u00A340,000 are exempt from the 8% Additional Dwelling Supplement (ADS).';
        }
      }
    }
  } else if (region === 'england') {
    document.getElementById('taxName').textContent = 'Total Stamp Duty (SDLT) Payable';
    if (!isRes) {
      rows = getSlices(price, [{ min: 0, max: 150000, rate: 0 }, { min: 150000, max: 250000, rate: 0.02 }, { min: 250000, max: Infinity, rate: 0.05 }]);
      note = 'Non-residential SDLT applies to commercial property, land, and mixed-use purchases (no second-home or non-resident surcharges).';
    } else {
      const nr = nonResident ? 0.02 : 0;
      if (buyerType === 'ftb' && price <= 500000) {
        rows = getSlices(price, [{ min: 0, max: 300000, rate: nr }, { min: 300000, max: 500000, rate: 0.05 + nr }]);
        note = 'First-Time Buyer SDLT relief applies: 0% up to \u00A3300,000 and 5% between \u00A3300,001 and \u00A3500,000.';
      } else {
        const add = (buyerType === 'additional' && price >= 40000) ? 0.05 : 0;
        const s = nr + add;
        rows = getSlices(price, [{ min: 0, max: 125000, rate: s }, { min: 125000, max: 250000, rate: 0.02 + s }, { min: 250000, max: 925000, rate: 0.05 + s }, { min: 925000, max: 1500000, rate: 0.10 + s }, { min: 1500000, max: Infinity, rate: 0.12 + s }]);
        if (buyerType === 'ftb' && price > 500000) note = 'Properties over \u00A3500,000 do not qualify for England/NI First-Time Buyer relief; standard SDLT rates apply.';
        else if (add > 0) note = 'Includes the 5% higher-rate surcharge on each band for additional residential properties of \u00A340,000 or more.';
        else if (buyerType === 'additional') note = 'Additional residential properties under \u00A340,000 are exempt from the 5% SDLT surcharge.';
      }
    }
  } else {
    document.getElementById('taxName').textContent = 'Total Welsh LTT Payable';
    if (!isRes) {
      rows = getSlices(price, [{ min: 0, max: 225000, rate: 0 }, { min: 225000, max: 250000, rate: 0.01 }, { min: 250000, max: 1000000, rate: 0.05 }, { min: 1000000, max: Infinity, rate: 0.06 }]);
      note = 'Non-residential Welsh LTT applies to commercial property, shops, offices, and agricultural land.';
    } else if (buyerType === 'additional' && price >= 40000) {
      rows = getSlices(price, [{ min: 0, max: 180000, rate: 0.05 }, { min: 180000, max: 250000, rate: 0.085 }, { min: 250000, max: 400000, rate: 0.10 }, { min: 400000, max: 750000, rate: 0.125 }, { min: 750000, max: 1500000, rate: 0.15 }, { min: 1500000, max: Infinity, rate: 0.17 }]);
      note = 'Wales uses a separate higher-rate band structure (5% to 17%) for additional residential properties of \u00A340,000 or more.';
    } else {
      rows = getSlices(price, [{ min: 0, max: 225000, rate: 0 }, { min: 225000, max: 400000, rate: 0.06 }, { min: 400000, max: 750000, rate: 0.075 }, { min: 750000, max: 1500000, rate: 0.10 }, { min: 1500000, max: Infinity, rate: 0.12 }]);
      if (buyerType === 'ftb') note = 'Wales does not offer a separate First-Time Buyer relief; all main-residence buyers benefit from the \u00A3225,000 0% threshold.';
      else if (buyerType === 'additional') note = 'Additional residential properties under \u00A340,000 are exempt from Welsh higher residential rates.';
    }
  }

  if (rows.length === 0) rows.push({ label: 'Up to threshold', rate: '0%', taxable: 0, tax: 0 });
  const totalTax = rows.reduce((sum, r) => sum + r.tax, 0);

  const tbody = document.getElementById('breakdownBody');
  tbody.innerHTML = '';
  rows.forEach(function(r) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td'); td1.textContent = r.label;
    const td2 = document.createElement('td'); td2.className = 'num'; td2.textContent = r.rate;
    const td3 = document.createElement('td'); td3.className = 'num'; td3.textContent = fmtGBP.format(r.taxable);
    const td4 = document.createElement('td'); td4.className = 'num';
    const b = document.createElement('strong'); b.textContent = fmtGBP.format(r.tax); td4.appendChild(b);
    tr.append(td1, td2, td3, td4);
    tbody.appendChild(tr);
  });

  document.getElementById('totalTax').textContent = fmtGBP.format(totalTax);
  document.getElementById('effectiveRate').textContent = (price > 0 ? ((totalTax / price) * 100).toFixed(2) : '0.00') + '%';
  document.getElementById('reliefNote').textContent = note;
}

['region', 'propType', 'price', 'buyerType', 'nonResident'].forEach(function(id) {
  document.getElementById(id).addEventListener('input', calculateTax);
  document.getElementById(id).addEventListener('change', calculateTax);
});

calculateTax();
