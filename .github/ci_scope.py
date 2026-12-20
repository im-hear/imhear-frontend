"""Select reviewed PR checks; unknown changes and unresolved Git diffs fail closed."""

import os
import subprocess
import sys
from pathlib import PurePosixPath

REPOSITORY = "frontend"


def classify(path):
    # Git -z preserves newlines. Never interpret a path as a shell expression.
    parts = PurePosixPath(path).parts
    if (
        not path
        or any(part in {".", ".."} for part in parts)
        or "\\" in path
        or any(ord(c) < 32 for c in path)
    ):
        return "full"
    if path in {"README.md", "AGENTS.md", "SECURITY.md"} or (
        path.startswith("docs/") and path.endswith(".md")
    ):
        return "docs"
    # Shared auth, navigation, transport, styles and deployment fall through to full.
    if path.startswith(
        ("src/features/stock/", "src/features/news/")
    ) and path.endswith((".ts", ".vue")):
        return "fast"
    if path in {
        "src/views/StockView.vue",
        "src/views/MarketView.vue",
        "src/views/NewsView.vue",
        "tests/unit/components/common/AppToast.test.ts",
        "tests/unit/features/accessibility/stores/audioSequence.test.ts",
        "tests/unit/features/accessibility/stores/preferences.test.ts",
        "tests/unit/features/accessibility/utils/pageNarration.test.ts",
        "tests/unit/features/agent/composables/useAgentShortcut.test.ts",
        "tests/unit/features/agent/stores/conversation.test.ts",
        "tests/unit/features/news/api/companies.test.ts",
        "tests/unit/features/news/api/documents.api.test.ts",
        "tests/unit/features/news/api/documents.contract.test.ts",
        "tests/unit/features/news/composables/useCompanySearch.test.ts",
        "tests/unit/features/news/composables/useDocuments.test.ts",
        "tests/unit/features/stock/api/kiwoom.test.ts",
        "tests/unit/features/stock/api/market.api.test.ts",
        "tests/unit/features/stock/api/quoteStream.test.ts",
        "tests/unit/features/stock/components/ChartSonification.test.ts",
        "tests/unit/features/stock/components/PriceChart.narration.test.ts",
        "tests/unit/features/stock/components/PriceChart.navigation.test.ts",
        "tests/unit/features/stock/components/PriceChart.test.ts",
        "tests/unit/features/stock/composables/stockStream.test.ts",
        "tests/unit/features/stock/composables/useMarketQuotes.test.ts",
        "tests/unit/features/stock/composables/useStockMarket.test.ts",
        "tests/unit/features/stock/testing/demo.test.ts",
        "tests/unit/features/stock/utils/candleNarration.test.ts",
        "tests/unit/features/stock/utils/chartSonification.perf.test.ts",
        "tests/unit/features/stock/utils/chartSonification.test.ts",
        "tests/unit/features/stock/utils/chartTrend.test.ts",
        "tests/unit/features/stock/utils/kiwoomQuote.test.ts",
        "tests/unit/features/stock/utils/quote.test.ts",
        "tests/unit/features/stock/utils/quotePerformance.test.ts",
        "tests/unit/features/stock/utils/quoteState.test.ts",
        "tests/unit/stores/pwa.test.ts",
        "tests/unit/utils/format.test.ts",
        "tests/unit/utils/tripleTap.test.ts",
    }:
        return "fast"
    if path.startswith("src/assets/") and path.endswith(
        (".png", ".webp", ".jpg", ".woff2")
    ):
        return "fast"
    if path in {
        "tests/e2e/app/chart-guidance.spec.ts",
        "tests/e2e/app/chart-sonification.spec.ts",
        "tests/e2e/app/company-search.spec.ts",
        "tests/e2e/app/documents.spec.ts",
    }:
        return "fast"
    return "full"


def select(paths):
    kinds = {classify(path) for path in paths}
    if not kinds or "full" in kinds:
        return "full"
    return "fast" if "fast" in kinds else "docs"


def git(*args):
    return subprocess.check_output(["git", *args])


def plan(event, base, head):
    if event != "pull_request" or not base or not head:
        return "full"
    try:
        parents = git("show", "-s", "--format=%P", "HEAD").decode().split()
        if parents != [base, head]:
            return "full"
        # Compare the tested merge to its base. The PR files API can truncate.
        # --no-renames retains both the removed and added paths of a rename.
        raw = git("diff", "--no-renames", "--name-only", "-z", "HEAD^1", "HEAD", "--")
        if not raw.endswith(b"\0"):
            return "full"
        return select(raw[:-1].decode().split("\0"))
    except (OSError, UnicodeError, subprocess.CalledProcessError):
        print("Cannot resolve changed files; running the full suite")
        return "full"


def check_results(mode, scope, quality, auth):
    if scope != "success" or mode not in {"docs", "fast", "full"}:
        return False
    expected_quality = (
        "skipped" if mode == "docs" and REPOSITORY == "backend" else "success"
    )
    expected_auth = "success" if mode == "full" else "skipped"
    return quality == expected_quality and auth == expected_auth


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:
        if not check_results(
            *(
                os.getenv(key, "")
                for key in ("MODE", "SCOPE_RESULT", "QUALITY_RESULT", "AUTH_RESULT")
            )
        ):
            raise SystemExit(
                "Required CI checks failed, were cancelled, or unexpectedly skipped"
            )
        print("Every selected CI check passed")
    elif sys.argv[1:]:
        raise SystemExit("Unknown CI scope arguments")
    else:
        mode = plan(
            os.getenv("GITHUB_EVENT_NAME"), os.getenv("BASE_SHA"), os.getenv("HEAD_SHA")
        )
        print(f"CI scope: {mode}")
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            print(f"mode={mode}", file=output)
