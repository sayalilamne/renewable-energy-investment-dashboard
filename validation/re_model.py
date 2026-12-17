"""
Independent Python re-build of the renewable-energy project-finance model.

Written from the methodology document, not translated from the TypeScript engine, so that the two
implementations check each other's arithmetic. Both follow the same method, so agreement does not
prove the method itself: test_benchmarks.py does that with cases that have known answers.
Quarterly periods, nominal USD.
"""
from __future__ import annotations

from dataclasses import dataclass, field
import numpy as np

MACRS5 = np.array([0.20, 0.32, 0.192, 0.1152, 0.1152, 0.0576])
Z = {"P50": 0.0, "P90": 1.2816, "P99": 2.3263}


def q_rate(annual: float) -> float:
    return (1 + annual) ** 0.25 - 1


def npv(rate: float, cfs: np.ndarray) -> float:
    t = np.arange(1, len(cfs) + 1)
    return float(np.sum(np.asarray(cfs) / (1 + rate) ** t))


def irr(cfs: np.ndarray) -> float | None:
    """Per-period IRR: every sign change of NPV on a fine rate grid is located, and of the rates where
    NPV falls from positive to negative, one is refined: above zero if cash returned exceeds cash
    invested, otherwise the closest below zero, then any above."""
    cfs = np.asarray(cfs, dtype=float)
    if not (np.any(cfs < 0) and np.any(cfs > 0)):
        return None
    grid = np.unique(np.concatenate([np.linspace(-0.2, 0.2, 801), np.geomspace(0.2, 5, 200)]))
    v = np.array([npv(g, cfs) for g in grid])
    falls = np.flatnonzero((v[:-1] > 0) & (v[1:] <= 0))
    if falls.size == 0:
        return None
    below, above = falls[grid[falls + 1] < 1e-12], falls[grid[falls + 1] >= 1e-12]
    prefer_below = npv(0.0, cfs) <= 0 and below.size > 0
    if not prefer_below and above.size == 0:
        return None
    j = int(below[-1] if prefer_below else above[0])
    a, b, fa, fb = grid[j], grid[j + 1], v[j], v[j + 1]
    for _ in range(200):  # Illinois-weighted false position
        c = (a * fb - b * fa) / (fb - fa)
        fc = npv(c, cfs)
        if abs(fc) < 1e-7 or abs(b - a) < 1e-15:
            return float(c)
        if fc * fb < 0:
            a, fa = b, fb
        else:
            fa /= 2
        b, fb = c, fc
    return float(c)


@dataclass
class Result:
    metrics: dict
    series: dict = field(default_factory=dict)
    sources_uses: dict = field(default_factory=dict)
    checks: dict = field(default_factory=dict)


def run(inp: dict, start_gearing: float = 0.6) -> Result:
    pr, te, cx, ox, rv, fi, tx, va = (inp[k] for k in ("project", "technical", "capex", "opex", "revenue", "financing", "tax", "valuation"))

    C = pr["constructionQuarters"] + pr["delayQuarters"]
    N = pr["operatingYears"] * 4
    T = C + N
    p_all = np.arange(T)
    cal_year = pr["fcYear"] + p_all // 4
    cal_q = p_all % 4  # 0..3
    k = np.arange(N)
    op_year = k // 4 + 1
    cy_ops, cq_ops = cal_year[C:], cal_q[C:]

    # ---------------- generation
    # every-year factor: weather noise averages out over the project's life, the other uncertainty does not
    weather = min(te["interannualSigma"], te["sigma"])
    systematic_var = te["sigma"] ** 2 - weather ** 2
    kP = 1 - Z[te["productionCase"]] * np.sqrt(systematic_var + weather ** 2 / pr["operatingYears"])
    shape = np.array(te["quarterlyShape"])[cq_ops]
    gen = (pr["mwac"] * 8760 * te["capacityFactorP50"] * te["generationMultiplier"] * shape
           * (1 - te["degradation"]) ** (op_year - 1) * (1 - te["availabilityLoss"]) * (1 - te["curtailment"]) * kP)

    # ---------------- revenue
    share = np.where(op_year <= rv["ppaTermYears"], rv["contractedShare"], 0.0)
    ppa_px = rv["ppaPrice"] * (1 + rv["ppaEscalator"]) ** (op_year - 1)
    mer_px = rv["merchantPriceBase"] * rv["merchantMultiplier"] * (1 + rv["merchantEscalator"]) ** (cy_ops - rv["merchantBaseYear"]) * rv["captureFactor"]
    ra = rv["raPerKwMonth"] * pr["mwac"] * 1000 * 3 * (1 + ox["inflation"]) ** (op_year - 1)
    revenue = gen * share * ppa_px + gen * (1 - share) * mer_px + ra

    # ---------------- costs
    hard = pr["mwac"] * 1e6 * cx["costPerWac"] * (1 + cx["overrunPct"])
    soft = hard * cx["devSoftPct"]
    prof = np.array(cx["spendProfile"][: pr["constructionQuarters"]])
    prof = prof / prof.sum()
    spend = np.zeros(C)
    spend[: len(prof)] = (hard + soft) * prof[:C]

    infl = (1 + ox["inflation"]) ** (op_year - 1)
    life = pr["operatingYears"]
    assessed = (hard + soft) * (1 - (1 - ox["assessedResidualPct"]) * (op_year - 1) / max(1, life - 1))
    om = ox["omPerKwYr"] * pr["mwac"] * 1000 / 4 * infl * ox["opexMultiplier"]
    ptax = ox["propertyTaxRate"] * assessed / 4 * ox["opexMultiplier"]
    land = ox["landAcres"] * ox["landLeasePerAcreYr"] / 4 * infl * ox["opexMultiplier"]
    ins = ox["insurancePctOfHard"] * hard / 4 * infl * ox["opexMultiplier"]
    am = ox["assetMgmtPerYr"] / 4 * infl * ox["opexMultiplier"]
    opex = om + ptax + land + ins + am
    ebitda = revenue - opex

    maint = np.where((op_year == ox["inverterReplacementYear"]) & (k % 4 == 0),
                     ox["inverterCostPerWac"] * pr["mwac"] * 1e6 * infl, 0.0)
    mmra = np.zeros(N)
    hits = np.flatnonzero(maint > 0)
    if hits.size:
        s = int(hits[0])
        n = min(20, s)
        if n:
            mmra[s - n: s] = maint[s] / n
        else:
            mmra[0] = maint[0]

    wc = revenue * ox["receivableQuarterFraction"] - opex * ox["payableQuarterFraction"]
    wc[-1] = 0.0
    wc0 = wc[0]
    dwc = np.diff(np.concatenate([[wc0], wc]))

    # ---------------- tax helpers
    tenor = min(N, fi["tenorYears"] * 4)
    rate_tax = tx["stateRate"] + tx["federalRate"] * (1 - tx["stateRate"])

    def tax_block(capitalised: float, fee: float, interest: np.ndarray):
        eligible = capitalised * tx["itcEligiblePct"]
        itc = eligible * tx["itcRate"] if tx["creditMode"] == "ITC" else 0.0
        mbasis = eligible - itc / 2
        if tx["bonusDepreciation"]:
            macrs_y = np.where(op_year == 1, mbasis, 0.0)
        else:
            sched = np.zeros(life + 1)
            sched[1:7] = MACRS5
            macrs_y = mbasis * sched[op_year]
        sl_y = np.where(op_year <= tx["nonEligibleLifeYears"], (capitalised - eligible) / tx["nonEligibleLifeYears"], 0.0)
        dep = (macrs_y + sl_y) / 4
        dep[:tenor] += fee / tenor  # loan fee is deducted over the loan, outside the ITC basis
        ti = ebitda - maint - interest - dep
        if tx["lossUse"] == "sponsor":
            tax = np.maximum(ti, 0) * rate_tax
            benefit = np.maximum(-ti, 0) * rate_tax
        else:
            benefit = np.zeros(N)
            cum = np.cumsum(ti.reshape(-1, 4), axis=1)  # income so far in each operating year
            due = np.zeros_like(cum)
            nol = 0.0
            for yr, ytd in enumerate(cum):
                inc = np.clip(ytd, 0, None)
                shelter = np.minimum(nol, tx["nolLimitPct"] * inc)
                due[yr] = (inc - shelter) * rate_tax
                nol += max(0.0, -ytd[-1]) - shelter[-1]
            tax = np.diff(due, axis=1, prepend=0.0).ravel()
        cfads = ebitda - tax - dwc - mmra
        return dict(itc=itc, dep=dep, tax=tax, benefit=benefit, cfads=cfads)

    # ---------------- financing (fixed point)
    r = (fi["baseRate"] + fi["margin"] + fi["rateShift"]) / 4
    # each revenue stream is sized at its own ratio, so a mixed quarter gets the revenue-weighted harmonic mean
    energy_rev = revenue - ra
    ppa_w = np.clip(np.divide(gen * share * ppa_px, energy_rev, out=np.zeros(N), where=energy_rev > 0), 0, 1)
    dscr_t = 1 / (ppa_w / fi["dscrContracted"] + (1 - ppa_w) / fi["dscrMerchant"])
    disc = (1 + r) ** -(np.arange(tenor) + 1)

    D = 0.0 if fi["allEquity"] else start_gearing * (hard + soft)
    uses_total = hard + soft
    dsra0 = 0.0
    interest = np.zeros(N)
    for _ in range(500):
        fee = D * fi["upfrontFeePct"]
        g = D / uses_total
        bal, idc, uses = 0.0, np.zeros(C), np.zeros(C)
        for p in range(C):
            idc[p] = bal * r
            uses[p] = spend[p] + idc[p] + (fee if p == 0 else 0) + ((dsra0 + wc0) if p == C - 1 else 0)
            bal += g * uses[p]
        new_uses = uses.sum()
        tb = tax_block(hard + soft + idc.sum(), fee, interest)
        ds_max = np.maximum(tb["cfads"][:tenor], 0) / dscr_t[:tenor]
        cap = float(ds_max @ disc)
        newD = 0.0 if fi["allEquity"] else min(cap, fi["gearingCap"] * new_uses)
        ds = np.zeros(N)
        ds[:tenor] = ds_max * (newD / cap if cap > 0 else 0)
        # amortise
        bal = newD
        new_int = np.zeros(N)
        prin = np.zeros(N)
        for j in range(N):
            new_int[j] = bal * r
            prin[j] = (bal if j == tenor - 1 else ds[j] - new_int[j]) if j < tenor else 0.0
            bal -= prin[j]
        new_dsra0 = ds[: fi["dsraQuarters"]].sum()
        delta = abs(newD - D) + abs(new_uses - uses_total) + abs(new_dsra0 - dsra0) + abs(new_int[0] - interest[0])
        D, uses_total, dsra0, interest = newD, new_uses, new_dsra0, new_int
        if delta < 1e-5:
            break
    ds = interest + prin
    ds[tenor:] = 0
    equity_con = uses * (1 - D / uses_total) if uses_total else uses

    # DSRA balance path
    dsra_bal = np.array([ds[j + 1: min(j + 1 + fi["dsraQuarters"], tenor)].sum() if j < tenor else 0.0 for j in range(N)])
    dsra_move = np.diff(np.concatenate([[dsra0], dsra_bal]))

    itc_cash = tb["itc"] * tx["itcTransferPrice"]
    eq_ops = tb["cfads"] - ds - dsra_move + tb["benefit"]
    eq_ops[0] += itc_cash
    eq_cf = np.concatenate([-equity_con, eq_ops])

    ub = tax_block(hard + soft, 0.0, np.zeros(N))
    proj_ops = ub["cfads"] + ub["benefit"]
    proj_ops[0] += ub["itc"] * tx["itcTransferPrice"]
    proj_con = -spend.copy()
    proj_con[-1] -= wc0  # opening working capital is paid in at COD and released in the last quarter
    proj_cf = np.concatenate([proj_con, proj_ops])

    # ---------------- metrics
    hq, pq = q_rate(va["equityHurdle"]), q_rate(va["projectDiscountRate"])
    e_irr_q, p_irr_q = irr(eq_cf), irr(proj_cf)
    e_irr = None if e_irr_q is None else (1 + e_irr_q) ** 4 - 1
    p_irr = None if p_irr_q is None else (1 + p_irr_q) ** 4 - 1
    contrib = np.where(eq_cf < 0, -eq_cf, 0.0)
    dscr = np.where(ds[:tenor] > 1, tb["cfads"][:tenor] / np.where(ds[:tenor] > 1, ds[:tenor], 1), np.nan)
    cum = np.cumsum(eq_cf)
    pay = next((int(op_year[j - C]) for j in range(C, T) if cum[j] >= 0), None)
    capex_all = np.concatenate([spend, np.zeros(N)])
    cost_all = capex_all + np.concatenate([np.zeros(C), opex + maint])
    mwh_all = np.concatenate([np.zeros(C), gen])
    pv_cfads = lambda n: float(np.sum(tb["cfads"][:n] / (1 + r) ** (np.arange(n) + 1)))

    metrics = dict(
        year1GenerationMWh=float(gen[:4].sum()),
        year1Revenue=float(revenue[:4].sum()),
        totalUses=float(uses_total),
        debt=float(D),
        equityInvested=float(contrib.sum()),
        equityIrr=e_irr,
        projectIrr=p_irr,
        equityNpv=npv(hq, eq_cf),
        projectNpv=npv(pq, proj_cf),
        equityMultiple=float(eq_cf[eq_cf > 0].sum() / contrib.sum()),
        paybackYear=pay,
        minDscr=float(np.nanmin(dscr)) if D > 0 else None,
        llcr=pv_cfads(tenor) / D if D > 0 else None,
        plcr=pv_cfads(N) / D if D > 0 else None,
        lcoe=npv(pq, cost_all) / npv(pq, mwh_all),
    )
    series = dict(
        generationMWh=np.concatenate([np.zeros(C), gen]),
        revenue=np.concatenate([np.zeros(C), revenue]),
        cfads=np.concatenate([np.zeros(C), tb["cfads"]]),
        tax=np.concatenate([np.zeros(C), tb["tax"]]),
        taxBenefit=np.concatenate([np.zeros(C), tb["benefit"]]),
        ebitda=np.concatenate([np.zeros(C), ebitda]),
        interest=np.concatenate([np.zeros(C), interest]),
        debtService=np.concatenate([np.zeros(C), ds]),
        equityCashFlow=eq_cf,
        projectCashFlow=proj_cf,
    )
    su = dict(hard=hard, soft=soft, idc=idc.sum(), fee=fee, dsra=dsra0, wc=wc0, uses=uses_total,
              debt=float(g * uses.sum()), equity=float(equity_con.sum()))
    checks = dict(
        sources_uses=abs(su["debt"] + su["equity"] - (hard + soft + su["idc"] + fee + dsra0 + wc0)),
        debt_repaid=abs(bal),
        dscr_flat=float(np.nanmax(np.abs(dscr - dscr_t[:tenor] * (cap / D if D > 0 else 1)))) if D > 0 else 0.0,
        min_principal=float(prin.min()),
    )
    return Result(metrics=metrics, series=series, sources_uses=su, checks=checks)
