const fmtGBP = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 });

function calcPurchaseTax(region, price, isFTB) {
  let bands = [];
  if (region === 'scotland') {
    const nil = isFTB ? 175000 : 145000;
    bands = [{ min: 0, max: nil, r: 0 }, { min: nil, max: 250000, r: 0.02 }, { min: 250000, max: 325000, r: 0.05 }, { min: 325000, max: 750000, r: 0.10 }, { min: 750000, max: Infinity, r: 0.12 }];
  } else if (region === 'england') {
    if (isFTB && price <= 500000) {
      bands = [{ min: 0, max: 300000, r: 0 }, { min: 300000, max: 500000, r: 0.05 }];
    } else {
      bands = [{ min: 0, max: 125000, r: 0 }, { min: 125000, max: 250000, r: 0.02 }, { min: 250000, max: 925000, r: 0.05 }, { min: 925000, max: 1500000, r: 0.10 }, { min: 1500000, max: Infinity, r: 0.12 }];
    }
  } else {
    bands = [{ min: 0, max: 225000, r: 0 }, { min: 225000, max: 400000, r: 0.06 }, { min: 400000, max: 750000, r: 0.075 }, { min: 750000, max: 1500000, r: 0.10 }, { min: 1500000, max: Infinity, r: 0.12 }];
  }
  return bands.reduce((sum, b) => price > b.min ? sum + (Math.min(price, b.max) - b.min) * b.r : sum, 0);
}

function simulate(years, p) {
  const deposit = p.homePrice * (p.depositPct / 100);
  const loan = Math.max(0, p.homePrice - deposit);
  const tax = calcPurchaseTax(p.region, p.homePrice, p.buyerStatus === 'ftb');
  const upfrontCash = deposit + tax + p.buyingFees;

  const rMonth = (p.mortgageRate / 100) / 12;
  const nMonths = p.mortgageTerm * 12;
  const monthlyMortgage = loan > 0
    ? (rMonth > 0 ? loan * (rMonth * Math.pow(1 + rMonth, nMonths)) / (Math.pow(1 + rMonth, nMonths) - 1) : loan / nMonths)
    : 0;

  let balance = loan;
  let homeVal = p.homePrice;
  let currRent = p.monthlyRent;
  let renterPot = upfrontCash;
  let buyerSidePot = 0;

  const rInvMonth = Math.pow(1 + p.investReturn / 100, 1 / 12) - 1;
  const totalMonths = years * 12;

  for (let m = 1; m <= totalMonths; m++) {
    if (m > 1 && (m - 1) % 12 === 0) {
      homeVal *= (1 + p.homeGrowth / 100);
      currRent *= (1 + p.rentGrowth / 100);
    }

    let mortgagePaid = 0;
    if (balance > 0) {
      const interest = balance * rMonth;
      const principal = Math.min(balance, monthlyMortgage - interest);
      balance = Math.max(0, balance - principal);
      mortgagePaid = interest + principal;
    }

    const monthlyMaint = (homeVal * (p.maintPct / 100)) / 12;
    const totalBuyOutflow = mortgagePaid + monthlyMaint;
    const diff = totalBuyOutflow - currRent;

    renterPot = renterPot * (1 + rInvMonth) + (diff > 0 ? diff : 0);
    buyerSidePot = buyerSidePot * (1 + rInvMonth) + (diff < 0 ? -diff : 0);
  }

  const sellingCosts = homeVal * 0.015;
  const buyNetWealth = (homeVal - balance - sellingCosts) + buyerSidePot;
  const rentNetWealth = renterPot;

  return { buyNetWealth, rentNetWealth, monthlyMortgage, tax, upfrontCash };
}

function updateCalculator() {
  const params = {
    region: document.getElementById('region').value,
    horizon: Number(document.getElementById('horizon').value),
    homePrice: Math.max(0, Number(document.getElementById('homePrice').value) || 0),
    depositPct: Math.min(100, Math.max(0, Number(document.getElementById('depositPct').value) || 0)),
    buyerStatus: document.getElementById('buyerStatus').value,
    mortgageRate: Math.max(0, Number(document.getElementById('mortgageRate').value) || 0),
    mortgageTerm: Math.max(1, Number(document.getElementById('mortgageTerm').value) || 25),
    homeGrowth: Number(document.getElementById('homeGrowth').value) || 0,
    maintPct: Math.max(0, Number(document.getElementById('maintPct').value) || 0),
    buyingFees: Math.max(0, Number(document.getElementById('buyingFees').value) || 0),
    monthlyRent: Math.max(0, Number(document.getElementById('monthlyRent').value) || 0),
    rentGrowth: Number(document.getElementById('rentGrowth').value) || 0,
    investReturn: Number(document.getElementById('investReturn').value) || 0
  };

  const main = simulate(params.horizon, params);
  const diff = main.buyNetWealth - main.rentNetWealth;
  const absDiff = fmtGBP.format(Math.abs(diff));

  const titleEl = document.getElementById('verdictTitle');
  if (diff >= 0) {
    titleEl.textContent = 'Buying leaves you ' + absDiff + ' better off after ' + params.horizon + ' years';
    titleEl.style.color = 'var(--primary)';
  } else {
    titleEl.textContent = 'Renting leaves you ' + absDiff + ' better off after ' + params.horizon + ' years';
    titleEl.style.color = 'var(--green)';
  }

  document.getElementById('verdictDetail').textContent =
    'Starting mortgage payment: ' + fmtGBP.format(main.monthlyMortgage) + '/mo vs. ' + fmtGBP.format(params.monthlyRent) + '/mo initial rent. ' +
    'Upfront cash required to buy: ' + fmtGBP.format(main.upfrontCash) + ' (including ' + fmtGBP.format(main.tax) + ' property tax).';

  document.getElementById('buyWealth').textContent = fmtGBP.format(main.buyNetWealth);
  document.getElementById('rentWealth').textContent = fmtGBP.format(main.rentNetWealth);

  const periods =;
  const tbody = document.getElementById('comparisonBody');
  tbody.innerHTML = '';

  periods.forEach(function(yr) {
    const res = simulate(yr, params);
    const gap = res.buyNetWealth - res.rentNetWealth;
    const tr = document.createElement('tr');
    if (yr === params.horizon) tr.style.background = '#f8fafc';

    const tdYr = document.createElement('td');
    tdYr.textContent = yr + (yr === 1 ? ' Year' : ' Years');

    const tdBuy = document.createElement('td');
    tdBuy.className = 'num';
    tdBuy.textContent = fmtGBP.format(res.buyNetWealth);

    const tdRent = document.createElement('td');
    tdRent.className = 'num';
    tdRent.textContent = fmtGBP.format(res.rentNetWealth);

    const tdDiff = document.createElement('td');
    tdDiff.className = 'num';
    tdDiff.textContent = (gap >= 0 ? '+' : '-') + fmtGBP.format(Math.abs(gap));

    const tdWin = document.createElement('td');
    tdWin.className = 'num ' + (gap >= 0 ? 'win-buy' : 'win-rent');
    tdWin.textContent = gap >= 0 ? 'Buying' : 'Renting';

    tr.append(tdYr, tdBuy, tdRent, tdDiff, tdWin);
    tbody.appendChild(tr);
  });

  document.getElementById('calcNote').textContent =
    'Assumes a fair apples-to-apples comparison: any upfront deposit, property tax, legal fees, or monthly savings not spent on housing are invested at ' +
    params.investReturn + '%/yr. Buying net wealth deducts 1.5% estimated estate agent and legal selling fees at the end of each period.';
}

['region', 'horizon', 'homePrice', 'depositPct', 'buyerStatus', 'mortgageRate', 'mortgageTerm', 'homeGrowth', 'maintPct', 'buyingFees', 'monthlyRent', 'rentGrowth', 'investReturn'].forEach(function(id) {
  document.getElementById(id).addEventListener('input', updateCalculator);
  document.getElementById(id).addEventListener('change', updateCalculator);
});

updateCalculator();
