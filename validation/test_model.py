"""Cross-checks the TypeScript engine against the independent Python re-build.

Run:  npx tsx scripts/export-results.ts && python -m pytest validation -q
"""
import json
from pathlib import Path

import numpy as np
import pytest

from re_model import run, irr, npv

HERE = Path(__file__).parent
TS = json.loads((HERE / "ts_results.json").read_text())
REL = 1e-4  # 0.01 %


def close(a, b, rel=REL, abs_=1.0):
    if a is None or b is None:
        return a is None and b is None
    return abs(a - b) <= max(abs_, rel * max(abs(a), abs(b)))


@pytest.fixture(scope="module", params=TS, ids=[s["id"] for s in TS])
def case(request):
    ts = request.param
    return ts, run(ts["inputs"])


METRICS = ["year1GenerationMWh", "year1Revenue", "totalUses", "debt", "equityInvested", "equityNpv",
           "projectNpv", "equityMultiple", "llcr", "plcr", "lcoe", "minDscr"]


@pytest.mark.parametrize("name", METRICS)
def test_headline_metric_matches(case, name):
    ts, py = case
    assert close(ts["metrics"][name], py.metrics[name]), f"{name}: TS {ts['metrics'][name]} vs PY {py.metrics[name]}"


@pytest.mark.parametrize("name", ["equityIrr", "projectIrr"])
def test_irr_matches_to_a_basis_point_hundredth(case, name):
    ts, py = case
    a, b = ts["metrics"][name], py.metrics[name]
    assert (a is None and b is None) or abs(a - b) < 1e-6


def test_payback_matches(case):
    ts, py = case
    assert ts["metrics"]["paybackYear"] == py.metrics["paybackYear"]


@pytest.mark.parametrize("name", ["generationMWh", "revenue", "ebitda", "cfads", "tax", "taxBenefit", "interest", "debtService", "equityCashFlow", "projectCashFlow"])
def test_quarterly_series_match(case, name):
    ts, py = case
    a = np.array(ts["series"][name], dtype=float)
    b = py.series[name]
    assert a.shape == b.shape
    gap = np.max(np.abs(a - b))
    assert gap <= max(1.0, REL * np.max(np.abs(a))), f"{name}: largest gap {gap:,.2f}"


def test_python_accounting_checks(case):
    _, py = case
    c = py.checks
    assert c["sources_uses"] < 1.0
    assert c["debt_repaid"] < 1.0
    assert c["dscr_flat"] < 1e-6
    assert c["min_principal"] > -1.0


def test_irr_helpers():
    cf = np.array([-100, 5, 5, 5, 105.0])
    assert abs(irr(cf) - 0.05) < 1e-9
    assert abs(npv(irr(cf), cf)) < 1e-6
