"""Loopback-only recording adapter. Run with DATA's venv from DATA/."""

import asyncio
import calendar
import hashlib
import json
import logging
import math
import os
import re
import time
from collections import OrderedDict
from contextlib import asynccontextmanager
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from imhear_market_data.kiwoom_rest import SEOUL, KiwoomRest
from imhear_market_data.kiwoom_snapshot import money
from starlette.middleware.trustedhost import TrustedHostMiddleware

logger = logging.getLogger(__name__)
CATALOG_CACHE_PATH = Path(__file__).resolve().parents[2] / "var" / "market-catalog.json"
CATALOG_CACHE_VERSION = 1
CATALOG_REFRESH_INTERVAL = 24 * 60 * 60
CATALOG_REFRESH_RETRY = 60 * 60
CatalogRow = dict[str, str]
catalog: dict[str, CatalogRow] = {}
catalog_search: tuple[tuple[str, str, CatalogRow], ...] = ()
cache = OrderedDict()
gate = asyncio.Lock()


def _catalog_from_items(items):
    if not isinstance(items, list) or len(items) > 20000:
        return None
    result = {}
    for item in items:
        if not isinstance(item, dict):
            return None
        symbol = item.get("symbol")
        name = item.get("name")
        market = item.get("market")
        if (
            not isinstance(symbol, str)
            or not re.fullmatch("[A-Z0-9]{6}", symbol)
            or not isinstance(name, str)
            or not name
            or not isinstance(market, str)
            or market not in {"코스피", "코스닥"}
        ):
            return None
        result[symbol] = {"symbol": symbol, "name": name, "market": market}
    return result or None


def _read_catalog_cache(path):
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        logger.warning(
            "Ignoring unreadable market catalog cache (%s)",
            type(error).__name__,
        )
        return None
    if (
        not isinstance(payload, dict)
        or type(payload.get("version")) is not int
        or payload["version"] != CATALOG_CACHE_VERSION
        or type(payload.get("fetchedAt")) not in (int, float)
        or not math.isfinite(payload["fetchedAt"])
    ):
        logger.warning("Ignoring invalid market catalog cache")
        return None
    items = _catalog_from_items(payload.get("items"))
    if items is None:
        logger.warning("Ignoring invalid market catalog cache items")
        return None
    return payload["fetchedAt"], items


def _write_catalog_cache(path, entries):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    try:
        with temporary.open("w", encoding="utf-8") as output:
            json.dump(
                {
                    "version": CATALOG_CACHE_VERSION,
                    "fetchedAt": time.time(),
                    "items": sorted(entries.values(), key=lambda item: item["symbol"]),
                },
                output,
                ensure_ascii=False,
                separators=(",", ":"),
            )
            output.write("\n")
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def _install_catalog(entries):
    global catalog, catalog_search
    catalog = entries
    catalog_search = tuple(
        (item["name"].casefold(), item["symbol"].casefold(), item)
        for item in sorted(entries.values(), key=lambda item: item["symbol"])
    )


async def _fetch_catalog(api):
    entries = {}
    for code, label in [("0", "코스피"), ("10", "코스닥")]:
        listing = await api.stock_list(code)
        pages = listing.get("pages")
        if not isinstance(pages, list):
            raise TypeError("Invalid Kiwoom stock-list response")
        for page in pages:
            rows = page.get("list") if isinstance(page, dict) else None
            if not isinstance(rows, list):
                raise TypeError("Invalid Kiwoom stock-list page")
            for row in rows:
                if not isinstance(row, dict):
                    continue
                symbol = row.get("code")
                name = row.get("name")
                if (
                    isinstance(symbol, str)
                    and re.fullmatch("[A-Z0-9]{6}", symbol)
                    and isinstance(name, str)
                    and name
                ):
                    entries[symbol] = {
                        "symbol": symbol,
                        "name": name,
                        "market": label,
                    }
    if not entries:
        raise ValueError("Kiwoom returned an empty stock catalog")
    return entries


async def _refresh_catalog(api, path):
    try:
        entries = await _fetch_catalog(api)
    except Exception:
        logger.exception("Could not refresh market catalog; keeping cached data")
        return False
    _install_catalog(entries)
    try:
        _write_catalog_cache(path, entries)
    except OSError:
        logger.exception("Could not persist refreshed market catalog")
        return False
    logger.info("Refreshed market catalog with %d listings", len(entries))
    return True


async def _refresh_catalog_periodically(api, path, delay):
    await asyncio.sleep(delay)
    while True:
        refreshed = await _refresh_catalog(api, path)
        await asyncio.sleep(
            CATALOG_REFRESH_INTERVAL if refreshed else CATALOG_REFRESH_RETRY
        )


@asynccontextmanager
async def lifespan(app):
    load_dotenv(".env")
    async with httpx.AsyncClient(trust_env=False, timeout=12) as client:
        api = app.state.api = KiwoomRest("paper", client)
        cached = _read_catalog_cache(CATALOG_CACHE_PATH)
        if cached is None:
            entries = await _fetch_catalog(api)
            _install_catalog(entries)
            try:
                _write_catalog_cache(CATALOG_CACHE_PATH, entries)
            except OSError:
                logger.exception("Could not persist initial market catalog")
            delay = CATALOG_REFRESH_INTERVAL
        else:
            fetched_at, entries = cached
            _install_catalog(entries)
            age = max(0, time.time() - fetched_at)
            delay = max(0, CATALOG_REFRESH_INTERVAL - age)

        refresh_task = asyncio.create_task(
            _refresh_catalog_periodically(api, CATALOG_CACHE_PATH, delay)
        )
        try:
            yield
        finally:
            refresh_task.cancel()
            try:
                await refresh_task
            except asyncio.CancelledError:
                pass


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
    rows = [
        item
        for name, symbol, item in catalog_search
        if term in name or term in symbol
    ]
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
