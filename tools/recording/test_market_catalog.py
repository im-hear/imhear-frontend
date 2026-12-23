import asyncio
import json
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import market


class MarketCatalogCacheTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.previous_catalog = market.catalog
        self.previous_search = market.catalog_search
        market._install_catalog({})
        self.temp_dir = tempfile.TemporaryDirectory()
        self.cache_path = Path(self.temp_dir.name) / "market-catalog.json"

    async def asyncTearDown(self):
        market._install_catalog(self.previous_catalog)
        market.catalog_search = self.previous_search
        self.temp_dir.cleanup()

    async def test_fresh_cache_serves_search_without_upstream_call(self):
        market._write_catalog_cache(
            self.cache_path,
            {
                "005930": {
                    "symbol": "005930",
                    "name": "삼성전자",
                    "market": "코스피",
                }
            },
        )

        class NoNetworkProvider:
            async def stock_list(self, _):
                raise AssertionError("fresh cache must not trigger a refresh")

        with (
            patch.object(market, "CATALOG_CACHE_PATH", self.cache_path),
            patch.object(market, "load_dotenv"),
            patch.object(market, "KiwoomRest", return_value=NoNetworkProvider()),
        ):
            async with market.lifespan(market.app):
                result = await market.search()

        self.assertEqual(result["total"], 1)
        self.assertEqual(result["items"][0]["symbol"], "005930")

    async def test_stale_cache_is_served_while_refresh_runs(self):
        self.cache_path.write_text(
            json.dumps(
                {
                    "version": market.CATALOG_CACHE_VERSION,
                    "fetchedAt": time.time() - market.CATALOG_REFRESH_INTERVAL - 1,
                    "items": [
                        {
                            "symbol": "005930",
                            "name": "삼성전자",
                            "market": "코스피",
                        }
                    ],
                }
            ),
            encoding="utf-8",
        )

        class BlockingProvider:
            def __init__(self):
                self.started = asyncio.Event()

            async def stock_list(self, _):
                self.started.set()
                await asyncio.Event().wait()

        provider = BlockingProvider()
        with (
            patch.object(market, "CATALOG_CACHE_PATH", self.cache_path),
            patch.object(market, "load_dotenv"),
            patch.object(market, "KiwoomRest", return_value=provider),
        ):
            async with asyncio.timeout(1):
                async with market.lifespan(market.app):
                    await provider.started.wait()
                    result = await market.search()

        self.assertEqual(result["items"][0]["symbol"], "005930")

    async def test_missing_cache_fetches_once_and_persists_catalog(self):
        class Provider:
            async def stock_list(self, market_code):
                symbol, name = (
                    ("005930", "삼성전자")
                    if market_code == "0"
                    else ("086520", "에코프로")
                )
                return {"pages": [{"list": [{"code": symbol, "name": name}]}]}

        with (
            patch.object(market, "CATALOG_CACHE_PATH", self.cache_path),
            patch.object(market, "load_dotenv"),
            patch.object(market, "KiwoomRest", return_value=Provider()),
        ):
            async with market.lifespan(market.app):
                result = await market.search(page=1, size=1)

        self.assertEqual(result["total"], 2)
        self.assertEqual(result["items"][0]["symbol"], "086520")
        cached = json.loads(self.cache_path.read_text(encoding="utf-8"))
        self.assertEqual(cached["version"], market.CATALOG_CACHE_VERSION)
        self.assertEqual(len(cached["items"]), 2)


if __name__ == "__main__":
    unittest.main()
