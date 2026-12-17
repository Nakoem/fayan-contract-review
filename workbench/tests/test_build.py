"""构建产物检查。

先运行 build.py，再检查 dist/index.html 的体积、外链与必备内容。
"""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist" / "index.html"
BUILD = ROOT / "build.py"


@pytest.fixture(scope="module")
def html() -> str:
    subprocess.run(
        [sys.executable, str(BUILD)],
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    assert DIST.exists(), "构建后没有 dist/index.html"
    return DIST.read_text(encoding="utf-8")


def test_size_under_limit(html):
    size = DIST.stat().st_size
    assert size < 4 * 1024 * 1024, f"体积超限：{size / 1024:.1f} KB"


def test_no_external_scripts(html):
    assert "<script src=" not in html and "<script src=" not in html.lower()


def test_no_external_stylesheets(html):
    assert '<link rel="stylesheet"' not in html.lower()


def test_no_remote_imports(html):
    assert "@import url(http" not in html.lower()


def test_csp_present(html):
    assert "Content-Security-Policy" in html


def test_build_placeholders_removed(html):
    assert "<!-- BUILD:STYLES -->" not in html
    assert "<!-- BUILD:VENDOR -->" not in html
    assert "<!-- BUILD:SCRIPTS -->" not in html


def test_disclaimer_present(html):
    assert "不构成法律意见" in html
    assert "执业律师复核" in html


def test_samples_embedded(html):
    for name in (
        "sample_lease.txt",
        "sample_employment.txt",
        "sample_sales.txt",
        "sample_service.txt",
        "sample_cooperation.txt",
        "sample_loan.txt",
    ):
        assert name in html, f"缺少示例：{name}"


def test_rules_embedded(html):
    assert html.count('r("r_') >= 100, "内置规则不足 100 条"
    assert "WB.RULES_META" in html, "缺少规则法条核对信息"


def test_pipeline_embedded(html):
    assert "WB.runPipeline" in html
    assert "WB.highlightContract" in html
    assert "WB.buildDocHtml" in html
    assert "WordSection1" in html


def test_review_stance_embedded(html):
    assert 'id="review-stance"' in html
    assert "WB.STANCES" in html
    assert "stanceLabel" in html


def test_docx_export_embedded(html):
    assert "WB.buildDocx" in html
    assert "application/vnd.openxmlformats-officedocument.wordprocessingml.document" in html
    assert "导出 .docx" in html
    assert "导出审查报告" in html


def test_documents_embedded(html):
    assert 'id="view-documents"' in html
    assert "WB.DOC_TYPES" in html
    assert "WB.buildDocMessages" in html
    assert "WB.buildDocDocx" in html
    assert "文书起草" in html


def test_templates_embedded(html):
    assert 'id="view-templates"' in html
    assert "WB.TEMPLATES" in html
    assert "WB.buildTemplateText" in html
    assert "WB.buildTemplateDocx" in html
    assert "合同范本" in html


def test_compare_embedded(html):
    assert 'id="view-compare"' in html
    assert "WB.compareContracts" in html
    assert "WB.buildCompareDocx" in html
    assert "合同版本对比" in html


def test_ocr_embedded(html):
    assert 'id="btn-ocr"' in html
    assert "WB.ocrFile" in html
    assert "WB.renderPdfPageImages" in html
    assert "识别文字" in html


def test_backup_embedded(html):
    assert 'id="btn-backup-export"' in html
    assert "WB.buildBackup" in html
    assert "WB.parseBackup" in html
    assert "备份与恢复" in html


def test_attachments_embedded(html):
    assert 'id="btn-add-attachment"' in html
    assert "WB.Attachments" in html
    assert "contract-workbench-files" in html


def test_counterparty_archive_embedded(html):
    assert 'id="party-drawer"' in html
    assert "partyGroups" in html
    assert "对方主体档案" in html


def test_law_lookup_embedded(html):
    assert 'id="view-law"' in html
    assert "WB.searchLaw" in html
    assert "法规 / 法条" in html
    assert "参考判例" in html


def test_rule_editor_embedded(html):
    assert 'id="view-rules"' in html
    assert "WB.RuleStore" in html
    assert 'id="rule-drawer"' in html


def test_rule_pack_embedded(html):
    assert 'id="btn-rule-pack-export"' in html
    assert 'id="btn-rule-pack-import"' in html
    assert "WB.RulePack" in html


def test_quality_trace_embedded(html):
    assert 'id="review-quality"' in html
    assert 'id="trace-drawer"' in html
    assert "WB.Quality" in html
    assert "审查轨迹" in html


def test_review_status_embedded(html):
    assert 'id="risk-status-filter"' in html
    assert 'id="risk-review-bar"' in html
    assert "WB.Review" in html
    assert "人工复核" in html


def test_material_categories_embedded(html):
    assert 'id="attachment-filter"' in html
    assert "data-attachment-category" in html
    assert "CATEGORIES" in html
    assert "付款凭证" in html


def test_assistant_embedded(html):
    assert 'id="view-assistant"' in html
    assert "WB.Assistant" in html
    assert "buildWriteMessages" in html
    assert "允许 AI 修改" in html


def test_approval_center_embedded(html):
    assert 'id="view-approvals"' in html
    assert "APPROVAL_STATUS_LABELS" in html
    assert "批准并执行" in html
    assert "validateProposal" in html


def test_login_gate_embedded(html):
    assert 'id="auth-screen"' in html
    assert 'class="app hidden"' in html
    assert "WB.Auth" in html
    assert "WB.AuthUI" in html
    assert "contract-workbench-auth" in html
    assert "PBKDF2" in html
    assert 'id="btn-logout"' in html
    assert "本机验证" in html
    assert "恢复码" in html
    assert 'id="auth-new"' in html
    assert 'id="btn-auth-new"' in html
    assert "submitNewWorkspace" in html


def test_sidebar_account_embedded(html):
    assert 'id="sidebar-time"' in html
    assert 'id="sidebar-date"' in html
    assert 'id="workspace-avatar"' in html
    assert 'id="btn-sidebar-logout"' in html
    assert "合同不出本机" not in html


def test_confirm_dialog_embedded(html):
    assert "WB.confirm" in html
    assert "showModal" in html
    assert "confirm-dialog" in html
    assert "alertdialog" in html
    for name in ("app.js", "login.js"):
        source = (ROOT / "src" / name).read_text(encoding="utf-8")
        assert "window.confirm" not in source
        assert "root.confirm" not in source


def test_file_parsers_embedded(html):
    assert 'id="pdfjs-main"' in html
    assert 'id="pdfjs-worker"' in html
    assert "WB.parseFile" in html
    assert "mammoth.extractRawText" in html


def test_vendor_licenses_present():
    assert (ROOT / "vendor" / "pdfjs" / "LICENSE").exists()
    assert (ROOT / "vendor" / "mammoth" / "LICENSE").exists()


def test_autogenerated_headers():
    for name in ("samples.js", "knowledge.js"):
        text = (ROOT / "src" / "data" / name).read_text(encoding="utf-8")
        assert "AUTO-GENERATED" in text, f"{name} 缺少自动生成标记"


def test_no_missing_scripts():
    for rel in (
        "storage.js",
        "auth.js",
        "confirm.js",
        "login.js",
        "attachments.js",
        "rule_store.js",
        "rule_pack.js",
        "file_parser.js",
        "app.js",
        "prompts.js",
        "llm.js",
        "pipeline.js",
        "docx.js",
        "documents.js",
        "law.js",
        "templates.js",
        "compare.js",
        "ocr.js",
        "backup.js",
        "quality.js",
        "review.js",
        "assistant.js",
    ):
        assert (ROOT / "src" / rel).exists(), f"缺少 {rel}"


def test_python_available():
    # 构建脚本自身可执行
    assert shutil.which(sys.executable)
