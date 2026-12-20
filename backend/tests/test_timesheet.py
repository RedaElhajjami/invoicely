from datetime import UTC, datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from app.services.timesheet import WorkCommit, commit_minutes, round_to_quarter, suggest_lines

PARIS = ZoneInfo("Europe/Paris")


def c(sha: str, at: str, message: str = "msg", pr: int | None = None) -> WorkCommit:
    return WorkCommit(
        sha=sha,
        message=message,
        authored_at=datetime.fromisoformat(at).replace(tzinfo=UTC),
        url=f"https://github.com/r/commit/{sha}",
        pr_number=pr,
        pr_title=f"PR {pr}" if pr else None,
        pr_url=f"https://github.com/r/pull/{pr}" if pr else None,
    )


def test_round_to_quarter() -> None:
    assert round_to_quarter(0) == Decimal("0.25")
    assert round_to_quarter(30) == Decimal("0.50")
    assert round_to_quarter(80) == Decimal("1.25")
    assert round_to_quarter(83) == Decimal("1.50")
    assert round_to_quarter(120) == Decimal("2.00")


def test_session_counts_gaps_and_first_commit() -> None:
    commits = [c("b", "2026-12-14T10:40:00"), c("a", "2026-12-14T10:00:00")]
    assert [(w.sha, m) for w, m in commit_minutes(commits)] == [("a", 30), ("b", 40)]


def test_long_pause_starts_a_new_session() -> None:
    commits = [c("a", "2026-12-14T09:00:00"), c("b", "2026-12-14T14:00:00")]
    assert [m for _, m in commit_minutes(commits)] == [30, 30]


def test_commits_of_a_pr_make_one_line() -> None:
    commits = [
        c("a", "2026-12-14T09:00:00", "fix: webhook", pr=12),
        c("b", "2026-12-14T10:00:00", "test: webhook", pr=12),
        c("d", "2026-12-14T11:00:00", "docs: README"),
    ]
    lines = suggest_lines(commits, PARIS)
    assert [s.description for s in lines] == [
        "PR 12 (#12)",
        "Développement du 14/12/2026 : docs: README",
    ]
    assert lines[0].minutes == 90 and lines[0].hours == Decimal("1.50")
    assert lines[0].pr_url == "https://github.com/r/pull/12"
    assert lines[1].hours == Decimal("1.00")


def test_commits_without_pr_are_grouped_by_local_day() -> None:
    # 23h30 UTC le 14 = 00h30 le 15 à Paris
    commits = [
        c("a", "2026-12-14T10:00:00", "feat: clients"),
        c("b", "2026-12-14T23:30:00", "feat: factures"),
        c("d", "2026-12-14T23:50:00", "feat: factures"),
    ]
    lines = suggest_lines(commits, PARIS)
    assert [s.description for s in lines] == [
        "Développement du 14/12/2026 : feat: clients",
        "Développement du 15/12/2026 : feat: factures",
    ]
    assert lines[1].minutes == 50


def test_long_descriptions_are_truncated() -> None:
    commits = [c(str(i), f"2026-12-14T10:{i:02d}:00", "x" * 60 + str(i)) for i in range(10)]
    (line,) = suggest_lines(commits, PARIS)
    assert len(line.description) == 200 and line.description.endswith("…")


def test_no_commits_no_lines() -> None:
    assert suggest_lines([], PARIS) == []
