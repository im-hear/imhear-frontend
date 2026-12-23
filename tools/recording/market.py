"""Loopback-only recording adapter. Run with DATA's venv from DATA/."""

import asyncio
import calendar
import hashlib
import re
import time
from collections import OrderedDict
from contextlib import asynccontextmanager
from datetime import UTC, date, datetime, timedelta

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from imhear_market_data.kiwoom_rest import SEOUL, KiwoomRest
from imhear_market_data.kiwoom_snapshot import money
from starlette.middleware.trustedhost import TrustedHostMiddleware

catalog = {}
cache = OrderedDict()
gate = asyncio.Lock()


@asynccontextmanager
async def lifespan(app):
    load_dotenv(".env")
    async with httpx.AsyncClient(trust_env=False, timeout=12) as client:
        api = app.state.api = KiwoomRest("paper", client)
        for code, label in [("0", "코스피"), ("10", "코스닥")]:
            listing = await api.stock_list(code)
            for page in listing["pages"]:
                for row in page["list"]:
                    s = row["code"]
                    if re.fullmatch("[A-Z0-9]{6}", s) and row["name"]:
                        catalog[s] = {"symbol": s, "name": row["name"], "market": label}
        yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])


@app.get("/api/capture/catalog")
async def listing():
    return list(catalog.values())


@app.get("/api/v1/market/stocks")
async def search(query: str = "", page: int = 0, size: int = 20):
    if page < 0 or size < 1 or size > 50 or len(query) > 80:
        raise HTTPException(400)
    term = query.strip().casefold()
    rows = [item for item in catalog.values() if term in item["name"].casefold() or term in item["symbol"].casefold()]
    rows.sort(key=lambda item: item["symbol"])
    return {"items": rows[page * size : (page + 1) * size], "total": len(rows), "page": page, "size": size}


async def read(symbol, kind, ttl):
    if symbol not in catalog:
        raise HTTPException(404)
    key = (symbol, kind)
    async with gate:
        if key in cache and time.monotonic() - cache[key][0] < ttl:
            return cache[key][1:]
        api = app.state.api
        today = datetime.now(SEOUL).date()
        try:
            if kind == "quote":
                data, _ = await api.query("ka10001", {"stk_cd": symbol})
                if data.get("stk_cd") != symbol or int(money(data["cur_prc"])) <= 0:
                    raise ValueError
                value = money(data["cur_prc"])
            else:
                day = kind == "DAY"
                body = {
                    "stk_cd": symbol,
                    "base_dt": today.strftime("%Y%m%d"),
                    "upd_stkpc_tp": "0",
                }
                if not day:
                    body["tic_scope"] = str(kind)
                rows = "stk_dt_pole_chart_qry" if day else "stk_min_pole_chart_qry"
                field, fmt = ("dt", "%Y%m%d") if day else ("cntr_tm", "%Y%m%d%H%M%S")
                lower = today - timedelta(days=93 if day else 8 if kind == 5 else 2)
                pages = await api.pages(
                    "ka10081" if day else "ka10080",
                    body,
                    rows,
                    symbol=symbol,
                    cutoff=(field, lower, fmt),
                )
                value = {}
                for page in pages:
                    for row in page[rows]:
                        stamp = datetime.strptime(row[field], fmt).replace(tzinfo=SEOUL)
                        if stamp.date() < lower or stamp > datetime.now(SEOUL):
                            continue
                        prices = [
                            int(money(row[f]))
                            for f in ("open_pric", "high_pric", "low_pric", "cur_prc")
                        ]
                        o, h, l, c = prices
                        v = int(row["trde_qty"])
                        if not (0 < l <= min(o, c) <= max(o, c) <= h and v >= 0):
                            continue
                        value[stamp] = (o, h, l, c, v)
                value = sorted(value.items())
        except (ValueError, KeyError, TypeError, RuntimeError, httpx.HTTPError):
            raise HTTPException(503, "시세 조회 실패") from None
        cache[key] = (time.monotonic(), value, datetime.now(UTC).isoformat())
        cache.move_to_end(key)
        if len(cache) > 80:
            cache.popitem(last=False)
        return cache[key][1:]


def common(symbol, source):
    return {
        "schemaVersion": 1,
        "symbol": symbol,
        "dataset": "live-kiwoom-paper",
        "source": source,
        "currency": "KRW",
        "coverage": "unknown",
        "sample": False,
    }


@app.get("/api/capture/quotes/{symbol}")
async def quote(symbol: str):
    price, received = await read(symbol, "quote", 4)
    try:
        points, _ = await read(symbol, 1, 45)
    except HTTPException:
        points = []
    return dict(
        **common(symbol, "kiwoom-rest-price"),
        price=price,
        receivedAt=received,
        asOf=None,
        chartAsOf=points[-1][0].isoformat() if points else None,
        eventId=hashlib.sha256(f"{symbol}/{received}/{price}".encode()).hexdigest(),
        sourceEventId=None,
        orderKey=None,
        status="unverified",
        maxAgeSeconds=30,
        policyVersion="local-rest-v1",
    )


@app.get("/api/capture/bars/{symbol}")
async def bars(symbol: str, start: datetime, end: datetime, intervalMinutes: int):
    step = intervalMinutes
    if step not in (1, 5) or not start.tzinfo or not end.tzinfo:
        raise HTTPException(400)
    points, at = await read(symbol, step, 45)
    result = []
    prev = None
    for stamp, (o, h, l, c, v) in points:
        if not start <= stamp < end:
            continue
        if stamp.minute % step or stamp.second:
            raise HTTPException(503)
        gap = prev and stamp - prev > timedelta(minutes=step)
        result.append(
            {
                "start": stamp.astimezone(UTC).isoformat(),
                "open": str(o),
                "high": str(h),
                "low": str(l),
                "close": str(c),
                "volume": v,
                "intervalSeconds": 60 * step,
                "revision": str(int(datetime.fromisoformat(at).timestamp())),
                "observedMinutes": 1,
                "gapBefore": "unknown" if gap else "none",
                "source": "kiwoom-rest-minute",
                "status": "provisional",
                "coverage": "unknown",
            }
        )
        prev = stamp
    return dict(
        **common(symbol, "kiwoom-rest-minute"),
        start=start,
        end=end,
        intervalMinutes=step,
        bars=result,
    )


@app.get("/api/capture/charts/{symbol}")
async def charts(symbol: str, start: date, end: date, interval: str):
    if interval not in ("DAY", "WEEK", "MONTH"):
        raise HTTPException(400)
    points, at = await read(symbol, "DAY", 180)
    groups = {}
    today = datetime.now(SEOUL).date()
    for stamp, (o, h, l, c, v) in points:
        d = stamp.date()
        if not start <= d <= end:
            continue
        first = last = d
        if interval == "WEEK":
            first = d - timedelta(days=d.weekday())
            last = first + timedelta(days=6)
        if interval == "MONTH":
            first = d.replace(day=1)
            last = d.replace(day=calendar.monthrange(d.year, d.month)[1])
        row = groups.setdefault(
            first,
            {
                "startDate": max(first, start),
                "endDate": min(last, end),
                "open": str(o),
                "high": str(h),
                "low": str(l),
                "volume": 0,
                "observedDays": 0,
                "partial": first < start or last > end,
                "inProgress": last >= today,
                "status": "provisional",
                "fetchedAt": at,
            },
        )
        row.update(
            close=str(c),
            high=str(max(h, int(row["high"]))),
            low=str(min(l, int(row["low"]))),
            volume=row["volume"] + v,
            observedDays=row["observedDays"] + 1,
        )
    return dict(
        **common(symbol, "kiwoom-rest-daily"),
        start=start,
        end=end,
        interval=interval,
        adjusted=False,
        bars=list(groups.values()),
    )
