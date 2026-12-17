"""Cases with answers that can be worked out by hand, so they test the method and not just agreement.

`simple()` strips the project down to one outflow and a level annuity: one construction quarter, flat
output, fixed price, no costs, no tax, no reserves. Textbook annuity formulas then give the exact answer.
src/engine/benchmarks.test.ts runs the same cases on the TypeScript engine.
"""
import json
from copy import deepcopy
from pathlib import Path

import numpy as np
import pytest

from re_model import run

DEFAULTS = json.loads((Path(__file__).parents[1] / "src/engine/defaults.json").read_text())
CAPEX, N = 100e6, 120


def simple(quarterly_cash: float) -> dict:
    i = deepcopy(DEFAULTS)
    i["project"].update(constructionQuarters=1)
    i["technical"].update(quarterlyShape=[0.25] * 4, degradation=0, availabilityLoss=0, curtailment=0, capacityFactorP50=0.3)
    i["capex"].update(costPerWac=1.0, devSoftPct=0, spendProfile=[1.0])
    i["opex"].update(omPerKwYr=0, propertyTaxRate=0, landLeasePerAcreYr=0, insurancePctOfHard=0, assetMgmtPerYr=0,
                     inflation=0, inverterCostPerWac=0, receivableQuarterFraction=0, payableQuarterFraction=0)
    mwh = 100 * 8760 * 0.3 / 4
    i["revenue"].update(ppaPrice=quarterly_cash / mwh, ppaTermYears=30)
    i["financing"].update(gearingCap=1.0, upfrontFeePct=0, dsraQuarters=0)
    i["tax"].update(federalRate=0, stateRate=0, creditMode="NONE")
    return i


def annuity(rate, n):
    return (1 - (1 + rate) ** -n) / rate


def test_project_irr_npv_and_lcoe_match_the_annuity_formula():
    q = 1.08 ** 0.25 - 1
    cash = CAPEX / annuity(q, N)  # level payment that returns exactly 8%
    i = simple(cash)
    i["valuation"]["projectDiscountRate"] = 0.08
    m = run(i).metrics
    assert m["projectIrr"] == pytest.approx(0.08, abs=1e-9)
    assert m["projectNpv"] == pytest.approx(0, abs=1)
    assert m["lcoe"] == pytest.approx(i["revenue"]["ppaPrice"], rel=1e-9)


def test_debt_size_matches_the_annuity_formula():
    i = simple(2.5e6)
    r = (i["financing"]["baseRate"] + i["financing"]["margin"]) / 4
    m = run(i).metrics
    assert m["debt"] == pytest.approx(2.5e6 / 1.30 * annuity(r, 72), rel=1e-9)
    assert m["llcr"] == pytest.approx(1.30, rel=1e-9)
    assert m["minDscr"] == pytest.approx(1.30, rel=1e-9)


def test_lifetime_tax_equals_rate_times_lifetime_profit():
    """Timing aside, total tax must be the rate on total profit, with half the ITC taken off the basis."""
    r = run(deepcopy(DEFAULTS))
    t, o, su = DEFAULTS["tax"], DEFAULTS["opex"], r.sources_uses
    rate = 0.0884 + 0.21 * (1 - 0.0884)
    maint = o["inverterCostPerWac"] * 100e6 * 1.025 ** 14
    cost = su["hard"] + su["soft"] + su["idc"]
    itc = cost * t["itcEligiblePct"] * t["itcRate"]
    profit = r.series["ebitda"].sum() - maint - r.series["interest"].sum() - su["fee"] - (cost - itc / 2)
    assert (r.series["tax"] - r.series["taxBenefit"]).sum() == pytest.approx(rate * profit, rel=1e-9)


@pytest.mark.parametrize("start", [0.0, 0.3, 1.5])
def test_debt_solver_reaches_the_same_answer_from_any_starting_guess(start):
    a, b = run(deepcopy(DEFAULTS)), run(deepcopy(DEFAULTS), start_gearing=start)
    assert a.metrics["debt"] == pytest.approx(b.metrics["debt"], abs=0.01)


def test_weather_averages_out_but_other_uncertainty_does_not():
    i = deepcopy(DEFAULTS)
    i["technical"]["productionCase"] = "P90"
    ratio = run(i).metrics["year1GenerationMWh"] / run(deepcopy(DEFAULTS)).metrics["year1GenerationMWh"]
    one_year = 1 - 1.2816 * 0.06
    assert one_year < ratio < 1
    assert ratio == pytest.approx(1 - 1.2816 * np.sqrt(0.06**2 - 0.03**2 + 0.03**2 / 30))
