"""核心纯逻辑测试（通过 Node 执行浏览器同名代码）。

覆盖：脱敏往返、等级映射、综合评分、规则匹配、报告 HTML 转义。
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"


def _node() -> str:
    node = shutil.which("node")
    if not node:
        pytest.skip("未安装 Node，跳过逻辑测试")
    return node


def _require(rel: str) -> str:
    p = (SRC / rel).as_posix()
    return f"require({json.dumps(p)});"


def test_core_logic():
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("data/rules.js"),
            _require("data/knowledge.js"),
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            _require("data/samples.js"),
            "const WB = globalThis.WB;",
            """
            // 确定性拆分：示例租赁合同应切出 ≥8 条
            const lease = WB.SAMPLES.find((s) => s.key === 'lease');
            const split = WB.splitClauses(lease.text);
            assert(split.length >= 8, 'splitClauses 只切出 ' + split.length + ' 条');
            assert(split[0].text.indexOf('第一条') === 0 || split[0].text.indexOf('房屋租赁合同') === 0);
            assert.deepStrictEqual(WB.splitClauses('没有条款编号的一段文字'), []);
            """,
            """
            // JSON 修复：多对象拼接 / 代码围栏 / 尾逗号
            assert.deepStrictEqual(WB.parseJSON('{"a":1}{"a":2}'), { a: 1 });
            assert.deepStrictEqual(WB.parseJSON('```json\\n{"a":1,}\\n```'), { a: 1 });
            assert.deepStrictEqual(WB.parseJSON('说明文字 {"a":[1,2]} 结束'), { a: [1, 2] });
            """,
            """
            // 脱敏往返
            const original = '甲方：张三，身份证320102199001011234，电话13800001111，邮箱a@b.com，账号6222020202020202020';
            const m = WB.maskText(original, ['张三']);
            assert(!m.text.includes('张三'));
            assert(!m.text.includes('320102199001011234'));
            assert(!m.text.includes('13800001111'));
            assert(!m.text.includes('a@b.com'));
            assert(/【主体1_[a-z0-9]+】/.test(m.text));
            assert.strictEqual(WB.unmaskText(m.text, m.map), original);
            """,
            """
            // 等级映射与评分
            assert.strictEqual(WB.deriveLevel({ fairness: 4, clarity: 1, exposure: 1 }), '高');
            assert.strictEqual(WB.deriveLevel({ fairness: 3, clarity: 1, exposure: 1 }), '中');
            assert.strictEqual(WB.deriveLevel({ fairness: 2, clarity: 2, exposure: 2 }), '低');
            assert.strictEqual(WB.computeScore({ high: 3, mid: 5, low: 2 }), 77);
            assert.strictEqual(WB.computeScore({ high: 20, mid: 0, low: 0 }), 100);
            """,
            """
            // 规则匹配：类型规则 + 通用规则
            const rules = WB.matchRules('房屋租赁合同', [{ index: 1, title: 'x', text: '押金 违约金 管辖 维修 费用承担' }]);
            assert(rules.some((r) => r.id === 'r_lease_penalty'));
            assert(rules.some((r) => r.id === 'r_common_jurisdiction'));
            assert(!rules.some((r) => r.id === 'r_loan_rate'));
            """,
            """
            // 审查视角：按合同角色映射；非法/缺失回落中立
            assert.strictEqual(WB.stanceLabel('房屋租赁合同', 'tenant'), '承租人');
            assert.strictEqual(WB.stanceLabel('房屋租赁合同', 'landlord'), '出租人');
            assert.strictEqual(WB.stanceLabel('劳动合同', 'employee'), '劳动者');
            assert.strictEqual(WB.stanceLabel('房屋租赁合同', 'neutral'), '中立（双方）');
            assert.strictEqual(WB.stanceLabel('房屋租赁合同', 'lender'), '中立（双方）');
            assert.strictEqual(WB.stanceLabel('房屋租赁合同', null), '中立（双方）');
            assert.strictEqual(WB.stanceLabel('__proto__', 'tenant'), '中立（双方）');
            """,
            """
            // 审查视角进入评估 / 复核提示词
            const evalMsgs = WB.buildEvalMessages({
              contractType: '房屋租赁合同', stanceLabel: '承租人',
              clauses: [{ index: 1, text: '押金不退' }],
              matchedRules: [], regSnippets: []
            });
            assert(evalMsgs[0].content.indexOf('审查视角') >= 0);
            assert(evalMsgs[0].content.indexOf('优先承租权') >= 0);
            assert(evalMsgs[0].content.indexOf('法定义务') >= 0);
            assert(evalMsgs[0].content.indexOf('同时覆盖') >= 0);
            assert(evalMsgs[0].content.indexOf('提前解约违约金') >= 0);
            assert(evalMsgs[0].content.indexOf('优先使用候选规则') >= 0);
            assert(evalMsgs[0].content.indexOf('必须在 findings 中以“条款缺失”提示') >= 0);
            assert(evalMsgs[0].content.indexOf('即使合同没有对应原文') >= 0);
            assert(evalMsgs[1].content.indexOf('审查视角：承租人') >= 0);
            const reviewMsgs = WB.buildReviewMessages({
              contractType: '房屋租赁合同', stanceLabel: '承租人',
              clauses: [], findings: [], lowRiskClauses: []
            });
            assert(reviewMsgs[1].content.indexOf('审查视角：承租人') >= 0);
            assert(reviewMsgs[0].content.indexOf('semantic|stance') >= 0);
            const stanceIssueMsgs = WB.buildEvalMessages({
              contractType: '房屋租赁合同', stanceLabel: '承租人',
              clauses: [{ index: 1, text: '押金不退' }],
              matchedRules: [], regSnippets: [],
              issues: [{ type: 'stance', description: '把对承租人有利的条款报为风险', suggestion: '移入低风险' }]
            });
            assert(stanceIssueMsgs[1].content.indexOf('stance 类必须按「审查视角」重评') >= 0);
            """,
            """
            // 审查视角进入报告元信息
            const htmlStance = WB.renderReport({
              contractType: '房屋租赁合同', stanceLabel: '承租人',
              findings: [], lowRiskClauses: [], summary: 's', dateText: '2026-11-24'
            });
            assert(htmlStance.indexOf('审查视角：承租人') >= 0);
            const htmlNeutral = WB.renderReport({
              contractType: '房屋租赁合同', findings: [], lowRiskClauses: [],
              summary: 's', dateText: '2026-11-24'
            });
            assert(htmlNeutral.indexOf('审查视角：中立（双方）') >= 0);
            """,
            """
            // 审查快照：显式传入 rules 时只读快照，不受全局 WB.RULES 影响
            const snapshot = [{
              id: 'snap_rule', contractType: '房屋租赁合同', keywords: ['押金'],
              enabled: true, name: '快照规则', condition: 'c', level: '高',
              basis: '民法典第1条', advice: 'a'
            }];
            const snapMatched = WB.matchRules('房屋租赁合同', [{ index: 1, text: '押金' }], snapshot);
            assert.strictEqual(snapMatched.length, 1);
            assert.strictEqual(snapMatched[0].id, 'snap_rule');
            assert.strictEqual(WB.matchRules('房屋租赁合同', [{ index: 1, text: '押金' }], []).length, 0);
            """,
            """
            // 低风险去重：已有 finding 的条款不再进 lowRisk；重复低风险只保留一条
            const check = WB.localChecks({
              clauses: [{ index: 1, text: 'a' }, { index: 2, text: 'b' }],
              findings: [{
                rule_id: 'x', clause_index: 1, clause_text: 'a',
                fairness: 4, clarity: 1, exposure: 1,
                risk_reason: 'r', basis: '民法典第1条', suggestion: 's'
              }],
              lowRiskClauses: [
                { clause_index: 1, clause_text: 'a', reason: 'dup' },
                { clause_index: 2, clause_text: 'b', reason: 'ok' },
                { clause_index: 2, clause_text: 'b2', reason: 'dup' }
              ],
              rules: []
            });
            assert.strictEqual(check.findings.length, 1);
            assert.strictEqual(check.lowRiskClauses.length, 1);
            assert.strictEqual(check.lowRiskClauses[0].clause_index, 2);
            assert.strictEqual(check.missing.length, 0);
            """,
            """
            // 索引纠正：模型写错一位时，按原文匹配回正确的条款
            const check2 = WB.localChecks({
              clauses: [
                { index: 1, text: '第一条 租金及支付方式 乙方应于每月五日前支付当月租金人民币一万五千元' },
                { index: 2, text: '第二条 押金 乙方应支付押金人民币四万五千元' }
              ],
              findings: [{
                rule_id: 'x', clause_index: 2,
                clause_text: '乙方应于每月五日前支付当月租金人民币一万五千元',
                fairness: 4, clarity: 1, exposure: 1,
                risk_reason: 'r', basis: '民法典第1条', suggestion: 's'
              }],
              lowRiskClauses: [{
                clause_index: 1,
                clause_text: '第二条 押金 乙方应支付押金人民币四万五千元',
                reason: 'ok'
              }],
              rules: []
            });
            assert.strictEqual(check2.findings[0].clause_index, 1);
            assert.strictEqual(check2.lowRiskClauses[0].clause_index, 2);
            assert.strictEqual(check2.missing.length, 0);
            """,
            """
            // 报告转义：合同文本里的 HTML 不得生效
            const html = WB.renderReport({
              contractType: '房屋租赁合同',
              findings: [{
                rule_id: 'x', rule_name: '<img>', clause_index: 1,
                clause_text: '<script>alert(1)</script>',
                fairness: 5, clarity: 5, exposure: 5,
                risk_reason: '<b>x</b>', basis: '民法典第585条',
                suggestion: '<i>y</i>', level: '高'
              }],
              lowRiskClauses: [],
              summary: '<script>alert(2)</script>',
              dateText: '2026-11-19'
            });
            assert(!html.includes('<script>'));
            assert(html.includes('&lt;script&gt;'));
            """,
            """
            // Word 导出：表格重排、去掉按钮/折叠块、保留法条参考并转义
            const wordDoc = WB.buildDocHtml({
              contractType: '房屋租赁合同',
              stanceLabel: '承租人',
              findings: [{
                rule_id: 'x', rule_name: '测试规则', clause_index: 1,
                clause_text: '<script>alert(1)</script>',
                fairness: 5, clarity: 5, exposure: 5,
                risk_reason: '<b>风险</b>', basis: '民法典第585条',
                suggestion: '<i>建议</i>', level: '高',
                refs: [{ topic: '测试法规', text: '参考原文' }]
              }],
              lowRiskClauses: [{ clause_index: 2, clause_text: '低风险条款', reason: '无风险' }],
              summary: '总结',
              dateText: '2026-11-24'
            });
            assert(wordDoc.includes('WordSection1'));
            assert(wordDoc.includes('@page WordSection1'));
            assert(wordDoc.includes('审查视角：承租人'));
            assert(wordDoc.includes('审查日期：2026-11-24'));
            assert(wordDoc.includes('P0 必须改'));
            assert(wordDoc.includes('低风险条款'));
            assert(wordDoc.includes('法条参考'));
            assert(!wordDoc.includes('copy-btn'));
            assert(!wordDoc.includes('<details'));
            assert(!wordDoc.includes('<button'));
            assert(!wordDoc.includes('<script>'));
            assert(wordDoc.includes('&lt;script&gt;'));

            // 缺失条款不应显示成“原文：（合同未约定）”
            const missingFinding = {
              rule_id: 'missing', rule_name: '缺失条款测试', clause_index: 0,
              clause_text: '（合同未约定）', fairness: 3, clarity: 3, exposure: 3,
              risk_reason: '合同未约定该条款', basis: '民法典第180条',
              suggestion: '建议补充', level: '中'
            };
            const missingDoc = WB.buildDocHtml({
              contractType: '房屋租赁合同', stanceLabel: '承租人',
              findings: [missingFinding], lowRiskClauses: [], summary: '总结', dateText: '2026-11-24'
            });
            assert(missingDoc.includes('缺失条款'));
            assert(missingDoc.includes('本合同未约定该条款'));
            assert(!missingDoc.includes('>原文<'));
            const missingReport = WB.renderReport({
              contractType: '房屋租赁合同', findings: [missingFinding],
              lowRiskClauses: [], summary: '总结', dateText: '2026-11-24'
            });
            assert(missingReport.includes('缺失条款'));
            assert(missingReport.includes('本合同未约定该条款'));

            // 同条款其他约定：第七条同时有逾期违约金和提前解约违约金
            const leaseClauses = [{
              index: 7,
              text: '第七条 违约责任\\n乙方逾期支付租金超过15日的，每逾期一日按应付租金的5%支付违约金。\\n任何一方提前解除合同的，应提前60日书面通知对方，并向对方支付相当于2个月租金的违约金。'
            }];
            const extraFinding = {
              rule_id: 'r_lease_penalty', rule_name: '违约金过高', clause_index: 7,
              clause_text: '乙方逾期支付租金超过15日的，每逾期一日按应付租金的5%支付违约金。',
              fairness: 5, clarity: 4, exposure: 5, level: '高',
              risk_reason: '日违约金畸高', basis: '民法典第585条', suggestion: '建议调整'
            };
            const extraReport = WB.renderReport({
              contractType: '房屋租赁合同', clauses: leaseClauses,
              findings: [extraFinding], lowRiskClauses: [], summary: '总结', dateText: '2026-11-24'
            });
            assert(extraReport.includes('其他约定'));
            assert(extraReport.includes('提前解除合同'));
            const extraDoc = WB.buildDocHtml({
              contractType: '房屋租赁合同', clauses: leaseClauses,
              findings: [extraFinding], lowRiskClauses: [], summary: '总结', dateText: '2026-11-24'
            });
            assert(extraDoc.includes('其他约定'));
            assert(extraDoc.includes('提前解除合同'));
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [_node(), "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_ledger_extract():
    """加入台账时从合同原文本地识别对方 / 金额 / 日期 / 付款节点。"""
    node = _node()
    samples = {
        key: (ROOT.parent / f"sample_{key}.txt").read_text(encoding="utf-8")
        for key in ("lease", "employment", "sales", "service", "loan", "cooperation")
    }
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("ledger.js"),
            "const WB = globalThis.WB;",
            f"const samples = {json.dumps(samples, ensure_ascii=False)};",
            "const now = new Date(2026, 10, 25);",
            """
            const leaseTenant = WB.Ledger.extractDraft(samples.lease, {
              contractType: '房屋租赁合同', stance: 'tenant', now
            });
            assert.strictEqual(leaseTenant.counterparty, '张三');
            assert.strictEqual(leaseTenant.sender, '李四');
            assert.strictEqual(leaseTenant.startDate, '2026-06-01');
            assert.strictEqual(leaseTenant.endDate, '2029-05-31');
            assert.strictEqual(leaseTenant.amount, '15,000/月');
            assert.strictEqual(leaseTenant.paymentAmount, '15000');
            assert.strictEqual(leaseTenant.paymentDate, '2026-12-05');
            assert(leaseTenant.note.indexOf('押金') >= 0);

            const leaseLandlord = WB.Ledger.extractDraft(samples.lease, {
              contractType: '房屋租赁合同', stance: 'landlord', now
            });
            assert.strictEqual(leaseLandlord.counterparty, '李四');
            assert.strictEqual(leaseLandlord.sender, '张三');

            const leaseNeutral = WB.Ledger.extractDraft(samples.lease, {
              contractType: '房屋租赁合同', stance: 'neutral', now
            });
            assert(leaseNeutral.counterparty.indexOf('张三') >= 0);
            assert(leaseNeutral.counterparty.indexOf('李四') >= 0);

            const employment = WB.Ledger.extractDraft(samples.employment, {
              contractType: '劳动合同', stance: 'employee', now
            });
            assert.strictEqual(employment.counterparty, '上海智创科技有限公司');
            assert.strictEqual(employment.startDate, '2026-06-01');
            assert.strictEqual(employment.endDate, '2029-05-31');
            assert.strictEqual(employment.amount, '18,000/月');
            assert.strictEqual(employment.paymentAmount, '18000');
            assert.strictEqual(employment.paymentDate, '2026-11-30');
            assert(employment.note.indexOf('试用期') >= 0);

            const sales = WB.Ledger.extractDraft(samples.sales, {
              contractType: '买卖合同', stance: 'buyer', now
            });
            assert.strictEqual(sales.counterparty, '北京华创电子科技有限公司');
            assert.strictEqual(sales.amount, '6050000');
            assert.strictEqual(sales.paymentAmount, '3025000');

            const service = WB.Ledger.extractDraft(samples.service, {
              contractType: '服务合同', stance: 'client', now
            });
            assert.strictEqual(service.counterparty, '北京云策数据技术有限公司');
            assert.strictEqual(service.amount, '1200000');
            assert.strictEqual(service.paymentAmount, '480000');

            const loan = WB.Ledger.extractDraft(samples.loan, {
              contractType: '借款合同', stance: 'borrower', now
            });
            assert.strictEqual(loan.counterparty, '陈建国');
            assert.strictEqual(loan.amount, '200000');
            assert(loan.note.indexOf('年利率') >= 0);
            assert.strictEqual(loan.endDate, '2028-04-09');

            const cooperation = WB.Ledger.extractDraft(samples.cooperation, {
              contractType: '合作协议', stance: 'partyA', now
            });
            assert.strictEqual(cooperation.counterparty, '杭州潮汐科技有限公司');
            assert(cooperation.note.indexOf('期限') >= 0);
            assert.strictEqual(cooperation.endDate, '2031-05-14');

            // 非模板写法：角色在前、无甲乙双方、金额用大写、服务费/供方需方
            const roleFirst = WB.Ledger.extractDraft(
              '出租人（甲方）：王强\\n承租人（乙方）：李娜\\n租赁期限：2025年1月1日至2027年12月31日\\n月租金：人民币8,000元\\n租金每月10日前支付。',
              { contractType: '房屋租赁合同', stance: 'tenant', now }
            );
            assert.strictEqual(roleFirst.counterparty, '王强');
            assert.strictEqual(roleFirst.amount, '8,000/月');
            assert.strictEqual(roleFirst.paymentAmount, '8000');

            const serviceFee = WB.Ledger.extractDraft(
              '甲方（委托方）：甲公司\\n乙方（服务方）：乙公司\\n服务费总额：人民币50,000元\\n服务期限：2025/3/1 - 2025/12/31\\n合同签订后5个工作日内支付50%（25,000元）。',
              { contractType: '服务合同', stance: 'client', now }
            );
            assert.strictEqual(serviceFee.counterparty, '乙公司');
            assert.strictEqual(serviceFee.amount, '50000');
            assert.strictEqual(serviceFee.paymentAmount, '25000');

            const salesVariant = WB.Ledger.extractDraft(
              '供方：A公司\\n需方：B公司\\n合同总价：￥1,200,000\\n交货期：2025年5月1日至2025年8月31日\\n签订日期：2025年4月1日\\n需方于2025年4月10日前支付30%预付款360,000元。',
              { contractType: '买卖合同', stance: 'buyer', now }
            );
            assert.strictEqual(salesVariant.counterparty, 'A公司');
            assert.strictEqual(salesVariant.amount, '1200000');
            assert.strictEqual(salesVariant.paymentAmount, '360000');

            const uppercaseOnly = WB.Ledger.extractDraft(
              '甲方（出借方）：张三\\n乙方（借款方）：李四\\n借款金额：人民币贰拾万元整\\n借款期限：24个月\\n年利率8%\\n签订日期：2025年1月1日',
              { contractType: '借款合同', stance: 'borrower', now }
            );
            assert.strictEqual(uppercaseOnly.amount, '200000');
            assert(uppercaseOnly.note.indexOf('期限 24个月') >= 0);

            const chineseService = WB.Ledger.extractDraft(
              '发包方：甲公司\\n承包方：乙公司\\n服务费总额为人民币壹拾贰万元整。\\n服务期限：2025年3月1日至2025年12月31日。',
              { contractType: '服务合同', stance: 'client', now }
            );
            assert.strictEqual(chineseService.counterparty, '乙公司');
            assert.strictEqual(chineseService.amount, '120000');

            const empty = WB.Ledger.extractDraft('', {});
            assert.strictEqual(empty.counterparty, '');
            assert.strictEqual(empty.amount, '');
            assert.strictEqual(empty.startDate, '');
            assert.strictEqual(empty.endDate, '');
            assert.strictEqual(empty.paymentDate, '');
            assert.strictEqual(empty.paymentAmount, '');
            assert.strictEqual(empty.note, '');
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_ledger_nodes():
    """台账多付款节点 / 续签：提醒、下次付款、ICS 与 CSV 都按节点展开。"""
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("ledger.js"),
            "const WB = globalThis.WB;",
            "const now = new Date(2026, 10, 25);",
            """
            const entry = {
              id: 'ct_1', title: '租赁合同', status: '履行中', contractType: '房屋租赁合同',
              counterparty: '张三', endDate: '2026-12-31', renewalDate: '2026-12-01',
              payments: [
                { id: 'p1', date: '2026-12-05', amount: '8000', note: '第二期' },
                { id: 'p2', date: '2026-11-30', amount: '7000', note: '第一期' },
              ],
            };
            const nodes = WB.Ledger.payments(entry);
            assert.strictEqual(nodes.length, 2);
            assert.strictEqual(nodes[0].id, 'p1');
            assert.strictEqual(WB.Ledger.nextPayment(entry, now).id, 'p2');
            assert.strictEqual(WB.Ledger.nextPayment({}, now), null);

            const legacy = { id: 'ct_2', paymentDate: '2026-12-10', paymentAmount: '500' };
            assert.strictEqual(WB.Ledger.payments(legacy).length, 1);
            assert.strictEqual(WB.Ledger.payments(legacy)[0].id, 'legacy');
            assert.strictEqual(WB.Ledger.payments({ payments: [{ date: 'bad' }] }).length, 0);

            const reminders = WB.Ledger.reminders([entry], now);
            assert(!reminders.some((r) => r.kind === '到期'));
            assert(reminders.some((r) => r.kind === '续签' && r.days === 6));
            assert.strictEqual(reminders.filter((r) => r.kind === '付款').length, 2);
            assert(reminders.filter((r) => r.kind === '付款').some((r) => r.note === '第一期'));
            assert(WB.Ledger.reminders([entry], now, 60).some((r) => r.kind === '到期' && r.days === 36));

            const ics = WB.Ledger.buildICS([entry]);
            assert(ics.includes('续签提醒'));
            assert(ics.includes('付款节点'));
            assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, 4);
            assert(ics.includes('UID:ct_1-pay-p1@'));
            assert(ics.includes('UID:ct_1-pay-p2@'));
            assert(ics.includes('UID:ct_1-renew@'));

            const csv = WB.Ledger.buildCSV([entry]);
            assert(csv.includes('续签日期'));
            assert(csv.includes('付款节点'));
            assert(csv.includes('第二期'));
            const row = csv.split('\\r\\n')[1];
            assert(row.includes('2026-11-30'));
            assert(row.includes('2026-12-01'));
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [_node(), "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_attachments():
    """附件管理：文件类型 / 大小限制与可读体积。"""
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("attachments.js"),
            "const WB = globalThis.WB;",
            """
            assert.strictEqual(WB.Attachments.extension('合同 原件.PDF'), 'pdf');
            assert.strictEqual(WB.Attachments.formatSize(512), '512 B');
            assert.strictEqual(WB.Attachments.formatSize(2048), '2.0 KB');
            assert.strictEqual(WB.Attachments.formatSize(25 * 1024 * 1024), '25.0 MB');
            assert.strictEqual(WB.Attachments.checkFile({ name: '合同.pdf', size: 1024 }, 0), '');
            assert(WB.Attachments.checkFile({ name: '程序.exe', size: 10 }, 0).indexOf('不支持') >= 0);
            assert(WB.Attachments.checkFile({ name: '无扩展名', size: 10 }, 0).indexOf('扩展名') >= 0);
            assert(WB.Attachments.checkFile({ name: '空.pdf', size: 0 }, 0).indexOf('空') >= 0);
            assert(WB.Attachments.checkFile({ name: '大.pdf', size: WB.Attachments.MAX_FILE + 1 }, 0).indexOf('25.0 MB') >= 0);
            assert(WB.Attachments.checkFile({ name: 'b.pdf', size: 1024 }, WB.Attachments.MAX_TOTAL).indexOf('合计') >= 0);
            assert.strictEqual(WB.Attachments.CATEGORIES.length, 7);
            assert.strictEqual(WB.Attachments.cleanCategory('payment'), 'payment');
            assert.strictEqual(WB.Attachments.cleanCategory('unknown'), 'other');
            assert.strictEqual(WB.Attachments.categoryLabel('supplement'), '补充协议');
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [_node(), "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_law_lookup():
    """法条速查：本地知识库、分类过滤与离线检索。"""
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("data/knowledge.js"),
            _require("law.js"),
            "const WB = globalThis.WB;",
            """
            const docs = WB.lawDocs();
            assert(docs.length >= 40, String(docs.length));
            const counts = WB.lawCategoryCounts();
            assert(counts['法规'] > 0 && counts['判例'] > 0 && counts['地方'] > 0 && counts['税务'] > 0 && counts['新规'] > 0);
            assert.strictEqual(counts['全部'], docs.length);

            const deposit = WB.searchLaw('押金', '全部');
            assert(deposit.length > 0);
            assert(deposit[0].doc.text.indexOf('押金') >= 0 || deposit[0].doc.title.indexOf('押金') >= 0);

            const cases = WB.searchLaw('违约金', '判例');
            assert(cases.length > 0);
            assert(cases.every((r) => r.doc.category === '判例'));

            const local = WB.searchLaw('备案', '地方');
            assert(local.length > 0);
            assert(local.every((r) => r.doc.category === '地方'));

            const tax = WB.searchLaw('', '税务');
            assert(tax.length > 0);
            assert(tax.every((r) => r.doc.category === '税务'));

            assert.strictEqual(WB.searchLaw('火星基地不存在', '全部').length, 0);
            assert(WB.lawTokenize('押金退还').indexOf('押金') >= 0);
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [_node(), "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_documents():
    """V2 文书：提示词、纯文本清理、Word HTML 转义。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            _require("docx.js"),
            _require("documents.js"),
            "const WB = globalThis.WB;",
            """
            const input = {
              docType: 'demand',
              contractTitle: '房屋租赁合同',
              contractType: '房屋租赁合同',
              stanceLabel: '承租人',
              sender: '李四',
              counterparty: '张三',
              amount: '15,000/月',
              dueDate: '2026-12-05',
              demandDate: '2026-12-20',
              facts: '承租人未按约支付租金。',
              findings: [{
                clause_index: 3, rule_name: '租金支付', level: '高',
                clause_text: '乙方应于每月5日前支付租金',
                risk_reason: '承租人逾期未付', basis: '民法典第721条'
              }]
            };
            const messages = WB.buildDocMessages(input);
            assert(messages[0].content.indexOf('文书起草助手') >= 0);
            assert(messages[0].content.indexOf('不得编造') >= 0);
            assert(messages[0].content.indexOf('律师复核') >= 0);
            assert(messages[1].content.indexOf('【发函方】李四') >= 0);
            assert(messages[1].content.indexOf('【对方主体】张三') >= 0);
            assert(messages[1].content.indexOf('第 3 条') >= 0);
            assert(messages[1].content.indexOf('乙方应于每月5日前支付租金') >= 0);

            const terminate = WB.buildDocMessages(Object.assign({}, input, { docType: 'terminate' }));
            assert(terminate[0].content.indexOf('解除合同通知书') >= 0);
            const rectify = WB.buildDocMessages(Object.assign({}, input, { docType: 'rectify' }));
            assert(rectify[0].content.indexOf('整改函') >= 0);
            assert.strictEqual(WB.DOC_TYPES.length, 6);
            const lawyer = WB.buildDocMessages(Object.assign({}, input, { docType: 'lawyer' }));
            assert(lawyer[0].content.indexOf('律师函（草稿）') >= 0);
            assert(lawyer[0].content.indexOf('不得编造律所') >= 0);
            assert(lawyer[0].content.indexOf('本稿需执业律师复核后方可发出') >= 0);
            assert(lawyer[1].content.indexOf('【文书类型】律师函（草稿）') >= 0);
            const renewal = WB.buildDocMessages(Object.assign({}, input, { docType: 'renewal' }));
            assert(renewal[0].content.indexOf('续签提醒函') >= 0);
            const notice = WB.buildDocMessages(Object.assign({}, input, { docType: 'notice' }));
            assert(notice[0].content.indexOf('合同变更通知') >= 0);
            assert.strictEqual(WB.docTypeMeta('missing').key, 'demand');

            const cleaned = WB.cleanDocText('```text\\n催款函\\n\\n正文\\n```');
            assert(cleaned.indexOf('```') < 0);
            assert(cleaned.indexOf('律师复核') >= 0);

            const html = WB.buildDocumentHtml({
              text: '催款函\\n\\n致：<script>alert(1)</script>\\n\\n正文',
              meta: '合同：<b>x</b>'
            });
            assert(html.indexOf('WordSection1') >= 0);
            assert(html.indexOf('&lt;script&gt;') >= 0);
            assert(html.indexOf('<script>') < 0);
            assert(html.indexOf('&lt;b&gt;x&lt;/b&gt;') >= 0);

            const blob = WB.buildDocDocx({ text: '催款函\\n\\n正文', meta: '测试' });
            assert(blob.type.indexOf('openxmlformats') >= 0);
            assert(blob.size > 1000);
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_templates():
    """V2 范本：本地字段替换、占位符、HTML 转义与 .docx。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            _require("docx.js"),
            _require("documents.js"),
            _require("templates.js"),
            "const WB = globalThis.WB;",
            """
            assert.strictEqual(WB.TEMPLATES.length, 6);
            const available = WB.TEMPLATES.filter((t) => t.available).map((t) => t.key);
            assert.deepStrictEqual(available, ['lease', 'employment', 'sales', 'service', 'cooperation', 'loan']);
            assert.strictEqual(WB.templateMeta('employment').contractType, '劳动合同');
            assert.strictEqual(WB.templateMeta('missing').key, 'lease');
            assert.strictEqual(WB.buildTemplateText('missing', {}), '');
            assert.strictEqual(WB.buildTemplateText('sales', {}).length > 0, true);
            WB.TEMPLATES.forEach((t) => {
              const text = WB.buildTemplateText(t.key, {});
              assert(text.length > 0, t.key);
              assert(text.indexOf('{{') < 0, t.key);
              const fieldKeys = new Set(t.fields.map((f) => f.key));
              const tokens = Array.from((t.body || '').matchAll(/\\{\\{([a-zA-Z0-9_]+)\\}\\}/g)).map((m) => m[1]);
              assert(tokens.every((key) => fieldKeys.has(key)), t.key);
            });

            const lease = WB.buildTemplateText('lease', {
              lessor: '李四', lessee: '张三', property: '上海市某区某路 1 号',
              monthlyRent: '5000 元'
            });
            assert(lease.indexOf('房屋租赁合同') >= 0);
            assert(lease.indexOf('李四') >= 0);
            assert(lease.indexOf('上海市某区某路 1 号') >= 0);
            assert(lease.indexOf('5000 元') >= 0);
            assert(lease.indexOf('【待填写：押金】') >= 0);
            assert(lease.indexOf('{{') < 0);
            assert(lease.indexOf('律师复核') >= 0);

            const labor = WB.buildTemplateText('employment', {
              employer: '上海某公司', employee: '李四', position: '产品运营',
              salary: '8000 元', probation: '无', probationSalary: '无',
              workHours: '标准工时制'
            });
            assert(labor.indexOf('劳动合同') >= 0);
            assert(labor.indexOf('上海某公司') >= 0);
            assert(labor.indexOf('产品运营') >= 0);
            assert(labor.indexOf('社会保险') >= 0);
            assert(labor.indexOf('劳动争议仲裁') >= 0);
            assert(labor.indexOf('试用期：无') >= 0);
            assert(labor.indexOf('乙方实行标准工时制。') >= 0);

            const sales = WB.buildTemplateText('sales', {
              seller: '甲公司', buyer: '乙公司', subject: '办公电脑',
              totalPrice: '100000 元', paymentTerms: '验收后 10 日内付清'
            });
            assert(sales.indexOf('买卖合同') >= 0);
            assert(sales.indexOf('甲公司') >= 0);
            assert(sales.indexOf('办公电脑') >= 0);
            assert(sales.indexOf('验收后 10 日内付清') >= 0);
            assert(sales.indexOf('风险，在交付之前') >= 0);

            const service = WB.buildTemplateText('service', {
              client: '甲公司', provider: '乙公司', serviceName: '品牌设计',
              fee: '50000 元', ipOwnership: '归甲方'
            });
            assert(service.indexOf('服务合同') >= 0);
            assert(service.indexOf('品牌设计') >= 0);
            assert(service.indexOf('知识产权归属：归甲方') >= 0);
            assert(service.indexOf('保密义务') >= 0);

            const cooperation = WB.buildTemplateText('cooperation', {
              partyA: '甲公司', partyB: '乙公司', projectName: '联名项目',
              profitShare: '甲方 60%、乙方 40%', term: '长期'
            });
            assert(cooperation.indexOf('合作协议') >= 0);
            assert(cooperation.indexOf('联名项目') >= 0);
            assert(cooperation.indexOf('甲方 60%、乙方 40%') >= 0);
            assert(cooperation.indexOf('退出机制') >= 0);

            const loan = WB.buildTemplateText('loan', {
              lender: '甲公司', borrower: '乙公司', amount: '100000 元',
              interestRate: '年利率 6%', guarantee: '无'
            });
            assert(loan.indexOf('借款合同') >= 0);
            assert(loan.indexOf('100000 元') >= 0);
            assert(loan.indexOf('年利率 6%') >= 0);
            assert(loan.indexOf('LPR 的四倍') >= 0);
            assert(loan.indexOf('担保方式：无') >= 0);

            const special = WB.buildTemplateText('lease', { lessor: 'A$&B' });
            assert(special.indexOf('A$&B') >= 0);

            const html = WB.buildTemplateHtml({
              text: '劳动合同\\n\\n甲方：<script>alert(1)</script>',
              meta: '合同：<b>x</b>'
            });
            assert(html.indexOf('WordSection1') >= 0);
            assert(html.indexOf('&lt;script&gt;') >= 0);
            assert(html.indexOf('<script>') < 0);
            assert(html.indexOf('&lt;b&gt;x&lt;/b&gt;') >= 0);

            const blob = WB.buildTemplateDocx({ text: '劳动合同\\n\\n正文', meta: '测试' });
            assert(blob.type.indexOf('openxmlformats') >= 0);
            assert(blob.size > 1000);
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_compare():
    """V3 版本对比：条款对齐、风险变化、转义与 .docx。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            _require("docx.js"),
            _require("compare.js"),
            "const WB = globalThis.WB;",
            """
            assert.strictEqual(WB.compareContracts('', 'x'), null);
            assert.strictEqual(WB.compareContracts('x', ''), null);

            const oldText = [
              '房屋租赁合同', '',
              '第一条 租金', '乙方应于每月5日前支付租金5000元。', '',
              '第二条 押金', '押金为10000元。', '',
              '第三条 转租', '未经甲方书面同意不得转租。'
            ].join('\\n');
            const newText = [
              '房屋租赁合同', '',
              '第一条 租金', '乙方应于每月10日前支付租金6000元。', '',
              '第二条 押金', '押金为10000元。', '',
              '第四条 维修', '房屋维修由甲方负责。'
            ].join('\\n');
            const result = WB.compareContracts(oldText, newText);
            assert.deepStrictEqual(result.summary, { same: 2, modified: 1, added: 1, removed: 1 });
            assert.strictEqual(result.rows.filter((r) => r.type === 'modified').length, 1);
            const modified = result.rows.find((r) => r.type === 'modified');
            assert(modified.oldHtml.indexOf('<del>') >= 0);
            assert(modified.newHtml.indexOf('<ins>') >= 0);
            assert.strictEqual(result.risk, null);
            assert(WB.renderCompareBody(result, { onlyChanged: true }).indexOf('只看变化') >= 0);

            const renumbered = WB.compareContracts(
              '第一条 租金\\n每月5日支付。\\n\\n第二条 押金\\n押金一万元。',
              '第三条 租金\\n每月5日支付。\\n\\n第四条 押金\\n押金一万元。'
            );
            assert.strictEqual(renumbered.summary.same, 2);
            assert.strictEqual(renumbered.summary.added, 0);
            assert.strictEqual(renumbered.summary.removed, 0);

            // 没有条款编号的纯段落文本：中间插一段，不能把后面整段都算成“修改”。
            const block = WB.compareContracts(
              '租金每月五千元，每月五日支付。\\n押金一万元，退租时无息返还。',
              '租金每月五千元，每月五日支付。\\n维修由甲方负责，七日内到场。\\n押金一万元，退租时无息返还。'
            );
            assert.deepStrictEqual(block.summary, { same: 2, modified: 0, added: 1, removed: 0 });

            // 超大文本（2000+ 条）走线性回退，避免 O(n×m) 动态规划卡死页面。
            const manyOld = Array.from({ length: 2001 }, (_x, i) =>
              '第' + (i + 1) + '条 条款' + (i + 1) + '\\n内容' + (i + 1) + '。'
            ).join('\\n');
            const manyNew = manyOld.replace('内容2001。', '内容2001变更。');
            const many = WB.compareContracts(manyOld, manyNew);
            assert.strictEqual(many.summary.same, 2000);
            assert.strictEqual(many.summary.modified, 1);

            const risk = WB.compareRisk({
              findings: [
                { rule_id: 'a', rule_name: '租金', level: '高', clause_index: 1, clause_text: '租金5000', risk_reason: '旧' },
                { rule_id: 'b', rule_name: '押金', level: '中', clause_index: 2, clause_text: '押金', risk_reason: '押金' }
              ],
              score: 50, contractType: '房屋租赁合同', stanceLabel: '中立（双方）'
            }, {
              findings: [
                { rule_id: 'a', rule_name: '租金', level: '中', clause_index: 1, clause_text: '租金6000', risk_reason: '新' },
                { rule_id: 'c', rule_name: '维修', level: '高', clause_index: 3, clause_text: '维修', risk_reason: '维修' }
              ],
              score: 55, contractType: '房屋租赁合同', stanceLabel: '中立（双方）'
            });
            assert.deepStrictEqual(risk.added.map((r) => r.rule_name), ['维修']);
            assert.deepStrictEqual(risk.resolved.map((r) => r.rule_name), ['押金']);
            assert.strictEqual(risk.levelChanged.length, 1);
            assert.strictEqual(risk.levelChanged[0].old.level, '高');
            assert.strictEqual(risk.levelChanged[0].new.level, '中');
            assert.strictEqual(risk.delta.score, 5);

            // 报告统计里的低风险包含 lowRiskClauses，比较时优先使用结果自带的 counts。
            const counted = WB.compareRisk({
              findings: [], counts: { high: 0, mid: 1, low: 7 }, score: 13
            }, {
              findings: [], counts: { high: 1, mid: 0, low: 9 }, score: 24
            });
            assert.deepStrictEqual(counted.old.counts, { high: 0, mid: 1, low: 7 });
            assert.deepStrictEqual(counted.new.counts, { high: 1, mid: 0, low: 9 });
            assert.strictEqual(counted.delta.low, 2);
            assert.strictEqual(counted.delta.score, 11);

            const emptyRisk = WB.compareRisk(null, undefined);
            assert.deepStrictEqual(emptyRisk.old.counts, { high: 0, mid: 0, low: 0 });
            assert.strictEqual(emptyRisk.delta.score, null);

            const unsafe = WB.compareContracts(
              '合同\\n\\n第一条 租金\\n<script>alert(1)</script>5000元。',
              '合同\\n\\n第一条 租金\\n<script>alert(2)</script>6000元。'
            );
            const unsafeHtml = WB.renderCompareBody(unsafe, { onlyChanged: true });
            assert(unsafeHtml.indexOf('<script>') < 0);
            assert(unsafeHtml.indexOf('&lt;script&gt;') >= 0);

            const html = WB.buildCompareHtml(result, '旧版：A · 新版：B');
            assert(html.indexOf('WordSection1') >= 0);
            assert(html.indexOf('合同版本对比') >= 0);
            assert(html.indexOf('<script>') < 0);
            // Word 会吞掉 <del>，导出 HTML 必须换成普通 span。
            assert(html.indexOf('<del>') < 0);
            assert(html.indexOf('<ins>') < 0);
            assert(html.indexOf('diff-del') >= 0);
            assert(html.indexOf('diff-ins') >= 0);

            const blob = WB.buildCompareDocx(result, '旧版：A · 新版：B');
            assert(blob.type.indexOf('openxmlformats') >= 0);
            assert(blob.size > 1000);
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_ocr():
    """OCR：图片消息格式、复用当前模型配置、无 Key / 非图片文件报错。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("prompts.js"),
            _require("llm.js"),
            _require("file_parser.js"),
            _require("ocr.js"),
            "const WB = globalThis.WB;",
            """
            (async () => {
              const original = WB.callLLM;
              let captured = null;
              WB.callLLM = async (opts) => {
                captured = opts;
                return { content: '第一条 租金\\n乙方应于每月5日前支付租金5000元。', usage: null };
              };
              const settings = {
                provider: 'dashscope',
                baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
                model: 'deepseek-v4.1-flash',
                apiKeys: { dashscope: 'test-key' }
              };
              try {
                const text = await WB.ocrImage('data:image/jpeg;base64,AAAA', settings);
                assert(text.indexOf('第一条 租金') >= 0);
                assert.strictEqual(captured.jsonMode, false);
                assert.strictEqual(captured.messages[0].content[1].type, 'image_url');
                assert.strictEqual(captured.messages[0].content[1].image_url.detail, 'high');
                assert.strictEqual(captured.extraBody.enable_thinking, false);

                await assert.rejects(
                  WB.ocrImage('data:image/jpeg;base64,AAAA', {
                    provider: 'dashscope', baseUrl: 'x', model: 'm', apiKeys: {}
                  }),
                  /API Key/
                );
                await assert.rejects(
                  WB.ocrFile(new File(['x'], 'x.txt', { type: 'text/plain' }), settings),
                  /只支持/
                );
              } finally {
                WB.callLLM = original;
              }
              console.log('OK');
            })().catch((e) => { console.error(e); process.exit(1); });
            """,
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_quality_summary():
    """审查质量卡：复核状态、耗时、规则与校验提示。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("quality.js"),
            "const WB = globalThis.WB;",
            """
            assert.strictEqual(WB.Quality.duration(950), '950ms');
            assert.strictEqual(WB.Quality.duration(1000), '1.0s');
            assert.strictEqual(WB.Quality.duration(12345), '12.3s');
            assert.strictEqual(WB.Quality.duration(undefined), '—');

            const empty = WB.Quality.summary({});
            assert.strictEqual(empty.status, '复核通过');
            assert.strictEqual(empty.tone, 'low');
            assert.strictEqual(empty.hasTrace, false);
            assert.strictEqual(empty.steps.length, 5);
            assert.strictEqual(empty.facts.rules, 0);
            assert.strictEqual(empty.facts.time, '—');

            const good = WB.Quality.summary({
              timings: { extract: 120, retrieve: 80, eval: 4500, review: 600, report: 30, total: 5330 },
              clauses: [{ index: 1 }, { index: 2 }],
              findings: [{ rule_name: 'A' }, { rule_name: 'B' }],
              matchedRules: [
                { id: 'r1', name: '规则一', level: '高', basis: '民法典第1条' },
                { id: 'r2', name: '规则二', level: '中' }
              ],
              regSnippets: [{ text: 'x' }],
              review: { passed: true, issues: [] },
              localIssues: [],
              reportHtml: '<div></div>'
            });
            assert.strictEqual(good.status, '复核通过');
            assert.strictEqual(good.facts.rules, 2);
            assert.strictEqual(good.facts.regs, 1);
            assert.strictEqual(good.facts.time, '5.3s');
            assert.strictEqual(good.steps[0].detail, '2 条');
            assert.strictEqual(good.steps[1].detail, '2 条规则 · 1 段法规');
            assert.strictEqual(good.steps[2].detail, '2 条风险');
            assert.strictEqual(good.hasTrace, true);
            assert.strictEqual(good.rules[0].name, '规则一');

            const local = WB.Quality.summary({
              review: { passed: true, issues: [] },
              localIssues: [{ severity: 'error', type: 'basis', description: '缺法条', suggestion: '补法条' }]
            });
            assert.strictEqual(local.tone, 'mid');
            assert.strictEqual(local.status, '本地校验 1 项提示');
            assert.strictEqual(local.issues[0].type, '法条');
            assert.strictEqual(local.issues[0].suggestion, '补法条');

            const re = WB.Quality.summary({
              reEvaluated: true,
              review: { passed: false, issues: [{ severity: 'error', type: 'coverage', description: '漏条' }] },
              timings: { total: 1000 }
            });
            assert.strictEqual(re.status, '已重评 1 轮');
            assert.strictEqual(re.tone, 'mid');
            assert.strictEqual(re.issues[0].source, '模型复核');

            const skipped = WB.Quality.summary({
              review: { passed: true, issues: [], skipped: 'time_budget' },
              timings: {}
            });
            assert.strictEqual(skipped.status, '本地校验通过');
            assert(skipped.note.indexOf('跳过') >= 0);

            const failed = WB.Quality.summary({ review: { passed: false, issues: [] } });
            assert.strictEqual(failed.status, '复核未通过');
            assert.strictEqual(failed.tone, 'high');
            console.log('OK');
            """,
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_review_status_logic():
    """人工复核：finding 身份证、状态归一化与进度统计。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("storage.js"),
            _require("review.js"),
            "const WB = globalThis.WB;",
            """
            const one = { rule_id: 'r_lease_penalty', clause_index: 2, clause_text: '甲方 可以 解除' };
            const two = { rule_id: 'r_lease_deposit', clause_index: 3, clause_text: '押金不退' };
            const key = WB.Review.findingKey(one);
            assert(key.indexOf('r_lease_penalty|2|') === 0);
            assert(key.indexOf('\\n') < 0);
            assert.strictEqual(WB.Review.findingKey(one), key);
            assert.strictEqual(WB.Review.normalizeStatus('confirmed'), 'confirmed');
            assert.strictEqual(WB.Review.normalizeStatus('whatever'), 'pending');
            assert.strictEqual(WB.Review.statusLabel('revised'), '已修改');
            assert.strictEqual(WB.Review.statusLabel('bad'), '待复核');

            const c = WB.Review.counts([one, two], { [key]: 'confirmed' });
            assert.strictEqual(c.total, 2);
            assert.strictEqual(c.pending, 1);
            assert.strictEqual(c.confirmed, 1);
            assert.strictEqual(c.done, 1);
            assert.strictEqual(WB.Review.summaryText(c), '已处理 1/2 · 待复核 1');

            const ignored = WB.Review.counts([one], { [key]: 'ignored' });
            assert.strictEqual(ignored.ignored, 1);
            assert.strictEqual(ignored.done, 1);

            const cleaned = WB.cleanReviewStatusStore({
              version: 1,
              reviews: {
                rv_1: {
                  'r1|1|x': { status: 'confirmed', updatedAt: 5 },
                  'r1|2|y': { status: 'bogus', updatedAt: 6 }
                },
                rv_empty: {}
              }
            });
            assert.strictEqual(cleaned.reviews.rv_1['r1|1|x'].status, 'confirmed');
            assert(!cleaned.reviews.rv_1['r1|2|y']);
            assert(!cleaned.reviews.rv_empty);
            console.log('OK');
            """,
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_assistant_logic():
    """V3.4 AI 助手：路由、提示词、Markdown 转义、修改提案与审批规则。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            _require("docx.js"),
            _require("assistant.js"),
            "const WB = globalThis.WB;",
            """
            assert.strictEqual(WB.Assistant.TEMPLATES.length, 8);
            assert.strictEqual(WB.Assistant.templateByKey('docPolish').write, true);
            assert.strictEqual(WB.Assistant.templateByKey('missing'), null);
            assert.strictEqual(WB.Assistant.templateByKey('__proto__'), null);

            const avail = { review: true, ledger: true, docs: false, rules: true, law: true, compare: false, history: true };
            const r1 = WB.Assistant.route('押金条款有什么风险', 'assistant', avail, []);
            assert.strictEqual(r1[0], 'review');
            const r2 = WB.Assistant.route('这个月哪些合同要续签', 'assistant', avail, []);
            assert(r2.indexOf('ledger') >= 0, r2.join(','));
            const r3 = WB.Assistant.route('随便问问', 'ledger', avail, ['review']);
            assert.strictEqual(r3[0], 'review');
            const r4 = WB.Assistant.route('押金 违约金 台账 续签 法条 对比', 'assistant', avail, []);
            assert(r4.length <= 2, r4.join(','));
            assert.deepStrictEqual(WB.Assistant.route('x', 'assistant', {}, []), []);

            const messages = WB.Assistant.buildMessages({
              question: '押金有什么风险？',
              template: 'plain',
              contexts: [{ key: 'review', label: '当前审查', text: '风险A：押金不退' }],
              history: [{ role: 'user', text: '之前的问题' }, { role: 'assistant', text: '之前的回答' }]
            });
            assert.strictEqual(messages.length, 4);
            assert(messages[0].content.indexOf('合同工作台的 AI 助手') >= 0);
            assert(messages[0].content.indexOf('不得编造') >= 0);
            assert(messages[3].content.indexOf('审查报告白话版') >= 0);
            assert(messages[3].content.indexOf('风险A：押金不退') >= 0);
            assert(messages[3].content.indexOf('【用户问题】押金有什么风险') >= 0);

            const emptyContext = WB.Assistant.buildMessages({ question: 'Q', contexts: [] });
            assert(emptyContext[1].content.indexOf('没有可读取的资料') >= 0);
            assert(emptyContext[1].content.indexOf('不要编造') >= 0);

            // 默认截断到 4000 字；带入全文时通过 limit 放宽，不能被静默截断。
            const longText = '甲'.repeat(5000);
            const shortCtx = WB.Assistant.buildMessages({ question: 'Q', contexts: [{ key: 'review', label: '当前审查', text: longText }] });
            assert(shortCtx[1].content.indexOf(longText) < 0);
            const fullCtx = WB.Assistant.buildMessages({
              question: 'Q',
              contexts: [{ key: 'review', label: '当前审查（含全文）', text: longText, limit: 54000 }]
            });
            assert(fullCtx[1].content.indexOf(longText) >= 0);

            const prompt = WB.Assistant.buildPromptText(messages);
            assert(prompt.indexOf('【系统】') >= 0);
            assert(prompt.indexOf('【用户】') >= 0);
            assert(prompt.indexOf('【助手】') >= 0);

            const cleaned = WB.Assistant.cleanAnswer('```md\\n### 结论\\n正文\\n```');
            assert(cleaned.indexOf('```') < 0);
            assert(cleaned.indexOf('正式使用前请复核') >= 0);

            const md = WB.Assistant.renderMarkdown('<script>alert(1)</script>\\n\\n**加粗**\\n\\n- 一\\n- 二');
            assert(md.indexOf('<script>') < 0);
            assert(md.indexOf('&lt;script&gt;') >= 0);
            assert(md.indexOf('<strong>加粗</strong>') >= 0);
            assert(md.indexOf('<ul><li>一</li><li>二</li></ul>') >= 0);

            const answerHtml = WB.Assistant.buildAnswerHtml({ title: '<b>回答</b>', text: '<script>x</script>\\n\\n正文' });
            assert(answerHtml.indexOf('WordSection1') >= 0);
            assert(answerHtml.indexOf('<script>x</script>') < 0);
            assert(answerHtml.indexOf('&lt;script&gt;x&lt;/script&gt;') >= 0);
            assert(answerHtml.indexOf('&lt;b&gt;回答&lt;/b&gt;') >= 0);

            assert.strictEqual(WB.Assistant.validateProposal({ target: 'report' }).ok, false);
            assert.strictEqual(WB.Assistant.validateProposal({ target: '__proto__' }).ok, false);
            assert.strictEqual(WB.Assistant.validateProposal({ target: 'docDraft', targetId: '', before: 'a', after: 'b' }).ok, false);
            assert.strictEqual(WB.Assistant.validateProposal({ target: 'docDraft', targetId: 'd1', before: 'a', after: 'a' }).ok, false);
            assert.strictEqual(
              WB.Assistant.validateProposal({ target: 'docDraft', targetId: 'd1', before: 'a', after: 'x'.repeat(30001) }).ok,
              false
            );
            const good = WB.Assistant.validateProposal({
              target: 'docDraft', targetId: 'd1', targetLabel: '催款函',
              before: '旧正文', after: '新正文', summary: '改语气'
            });
            assert.strictEqual(good.ok, true);
            assert.strictEqual(good.proposal.risk, '中');
            assert.strictEqual(good.proposal.after, '新正文');

            const writeMsgs = WB.Assistant.buildWriteMessages({
              instruction: '把第二段改正式一点',
              before: '催款函\\n\\n请尽快付款。',
              targetLabel: '测试合同 · 催款函'
            });
            assert(writeMsgs[0].content.indexOf('文书修改提案助手') >= 0);
            assert(writeMsgs[0].content.indexOf('完整正文') >= 0);
            assert(writeMsgs[0].content.indexOf('不是指令') >= 0);
            assert(writeMsgs[1].content.indexOf('把第二段改正式一点') >= 0);
            assert(writeMsgs[1].content.indexOf('请尽快付款') >= 0);

            const parsed = WB.Assistant.parseWriteResponse('```json\\n{"summary":"改语气","content":"新正文"}\\n```');
            assert.strictEqual(parsed.ok, true);
            assert.strictEqual(parsed.content, '新正文');
            assert.strictEqual(WB.Assistant.parseWriteResponse('{}').ok, false);
            assert.strictEqual(WB.Assistant.parseWriteResponse('not json').ok, false);

            assert.strictEqual(WB.Assistant.isDestructive('把台账全删了'), true);
            assert.strictEqual(WB.Assistant.isDestructive('把台账删了'), true);
            assert.strictEqual(WB.Assistant.isDestructive('清空所有审查历史'), true);
            assert.strictEqual(WB.Assistant.isDestructive('帮我改一下 API Key'), true);
            assert.strictEqual(WB.Assistant.isDestructive('把这条款删除会有什么风险？'), false);
            assert.strictEqual(WB.Assistant.isDestructive('把合同第3条删除会怎样？'), false);
            assert.strictEqual(WB.Assistant.isDestructive('删除合同里的条款会怎样？'), false);
            // 修改草稿里的某一段是合法写入指令，交给审批校验，不在入口一刀切拒绝。
            assert.strictEqual(WB.Assistant.isDestructive('把草稿第二段删除，改成一句话'), false);
            assert.strictEqual(WB.Assistant.isWriteIntent('帮我润色一下催款函'), true);
            assert.strictEqual(WB.Assistant.isWriteIntent('这条款有什么风险'), false);
            assert(WB.Assistant.writeHint().indexOf('审批中心') >= 0);

            const diff = WB.Assistant.diffLines('第一行\\n第二行\\n第三行', '第一行\\n改后的第二行\\n第三行');
            assert.strictEqual(diff.added, 1);
            assert.strictEqual(diff.removed, 1);
            assert(diff.lines.some((item) => item.type === 'del' && item.text === '第二行'));
            assert(diff.lines.some((item) => item.type === 'add' && item.text === '改后的第二行'));
            assert.strictEqual(diff.truncated, false);
            console.log('OK');
            """,
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_approval_log_logic():
    """审批日志：状态白名单、去重、长度截断与倒序。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("llm.js"),
            _require("storage.js"),
            "const WB = globalThis.WB;",
            """
            const list = WB.cleanApprovalLog([
              { id: 'a', status: 'approved', at: 2, targetLabel: 'x'.repeat(300), summary: '改了' },
              { id: 'a', status: 'rejected', at: 1 },
              { id: 'b', status: 'hacked', at: 3 },
              { id: 'c', status: 'undone', at: 4, proposalId: 'ap_1' }
            ]);
            assert.strictEqual(list.length, 2);
            assert.strictEqual(list[0].id, 'c');
            assert.strictEqual(list[1].id, 'a');
            assert.strictEqual(list[1].status, 'approved');
            assert.strictEqual(list[1].targetLabel.length, 200);

            const copied = WB.cleanApprovalLog([{ id: 'd', status: 'copied', at: 5 }]);
            assert.strictEqual(copied.length, 1);

            const many = Array.from({ length: 60 }, (_x, i) => ({ id: 'log_' + i, status: 'approved', at: i }));
            const capped = WB.cleanApprovalLog(many);
            assert.strictEqual(capped.length, 50);
            assert.strictEqual(capped[0].id, 'log_59');
            console.log('OK');
            """,
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_backup():
    """备份：不导出 API Key、结构校验、记录上限。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("backup.js"),
            "const WB = globalThis.WB;",
            """
            const backup = WB.buildBackup({
              settings: {
                provider: 'dashscope', model: 'deepseek-v4.1-flash',
                apiKeys: { dashscope: 'sk-secret', deepseek: 'sk-other' },
                masking: true, hiddenNames: ['张三'], allowAiWrite: true
              },
              reviews: [{ id: 'rv_1', contractText: '合同正文', result: { score: 1 } }],
              ledger: [{ id: 'ct_1', title: '租赁合同' }],
              documents: [{ id: 'doc_demand', docType: 'demand', content: '催款函草稿' }],
              reviewStatus: { version: 1, reviews: { rv_1: { 'r1|1|x': { status: 'confirmed', updatedAt: 1 } } } },
              approvalLog: [{ id: 'log_1', proposalId: 'ap_1', status: 'approved', at: 1, targetLabel: '催款函' }],
              rules: { overrides: {}, custom: [], updatedAt: 123 },
              current: { result: { score: 1 }, contractText: '合同正文' }
            });
            assert(JSON.stringify(backup).indexOf('sk-secret') < 0);
            assert.strictEqual(backup.data.settings.model, 'deepseek-v4.1-flash');
            assert.strictEqual(backup.data.settings.allowAiWrite, true);
            assert.strictEqual(backup.data.reviews.length, 1);
            assert.strictEqual(backup.data.documents.length, 1);
            assert.strictEqual(backup.data.current.result.score, 1);
            assert.strictEqual(backup.data.reviewStatus.reviews.rv_1['r1|1|x'].status, 'confirmed');
            assert.strictEqual(backup.data.approvalLog[0].status, 'approved');

            const parsed = WB.parseBackup(JSON.stringify(backup));
            assert.strictEqual(parsed.reviews[0].id, 'rv_1');
            assert.strictEqual(parsed.ledger[0].id, 'ct_1');
            assert.strictEqual(parsed.documents[0].content, '催款函草稿');
            assert.strictEqual(parsed.reviewStatus.reviews.rv_1['r1|1|x'].status, 'confirmed');
            assert.strictEqual(parsed.approvalLog[0].id, 'log_1');
            assert.strictEqual(parsed.rules.updatedAt, 123);
            // 旧备份没有 documents 字段：导入时应保留本机草稿，而不是清空。
            const legacy = WB.validateBackup({ app: 'contract-workbench', version: 1, data: { reviews: [], ledger: [] } });
            assert.strictEqual(legacy.documents, null);
            assert.strictEqual(legacy.reviewStatus, null);
            assert.strictEqual(legacy.approvalLog, null);
            assert.throws(() => WB.parseBackup('not json'), /JSON/);
            assert.throws(() => WB.parseBackup('{}'), /合同工作台/);
            const tooMany = Array.from({ length: 501 }, (_x, i) => ({ id: 'rv_' + i }));
            assert.throws(() => WB.validateBackup({ app: 'contract-workbench', version: 1, data: { reviews: tooMany } }), /500/);
            const capped = WB.buildBackup({ reviews: tooMany, ledger: tooMany, documents: tooMany });
            assert.strictEqual(capped.data.reviews.length, 500);
            assert.strictEqual(capped.data.ledger.length, 500);
            assert.strictEqual(capped.data.documents.length, 500);
            assert.throws(
              () => WB.validateBackup({ app: 'contract-workbench', version: 1, data: { documents: tooMany } }),
              /500/
            );
            console.log('OK');
            """,
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_document_docx_package(tmp_path):
    """文书导出也是真 .docx，正文转义且含律师复核提示。"""
    node = _node()
    out = tmp_path / "letter.docx"
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            "const fs = require('node:fs');",
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            _require("docx.js"),
            _require("documents.js"),
            "const WB = globalThis.WB;",
            "(async () => {",
            "  const blob = WB.buildDocDocx({",
            "    text: '催款函\\n\\n致：<script>x</script>\\n\\n正文\\n\\n本函为 AI 辅助草稿，正式发出前请由律师复核。',",
            "    meta: '关联合同：房屋租赁合同 · 文书类型：催款函'",
            "  });",
            "  assert(blob.type.indexOf('openxmlformats') >= 0);",
            "  const buf = Buffer.from(await blob.arrayBuffer());",
            "  fs.writeFileSync(process.env.DOCX_OUT, buf);",
            "  assert(buf[0] === 0x50 && buf[1] === 0x4b);",
            "  console.log('OK');",
            "})().catch((e) => { console.error(e); process.exit(1); });",
        ]
    )
    env = os.environ.copy()
    env["DOCX_OUT"] = str(out)
    proc = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
        env=env,
    )
    assert proc.returncode == 0, proc.stderr
    assert "OK" in proc.stdout

    with zipfile.ZipFile(out) as z:
        names = set(z.namelist())
        assert "word/afchunk.html" in names
        html = z.read("word/afchunk.html").decode("utf-8")
        assert "催款函" in html
        assert "律师复核" in html
        assert "&lt;script&gt;" in html
        assert "<script" not in html.lower()


def test_docx_export_package(tmp_path):
    """Word 导出是真 .docx（ZIP + altChunk），不是 HTML 改扩展名。"""
    node = _node()
    out = tmp_path / "report.docx"
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            "const fs = require('node:fs');",
            _require("data/rules.js"),
            _require("data/knowledge.js"),
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            _require("docx.js"),
            "const WB = globalThis.WB;",
            "(async () => {",
            "  const blob = WB.buildDocx({",
            "    contractType: '房屋租赁合同', stanceLabel: '承租人',",
            "    findings: [{ rule_id:'x', rule_name:'测试规则', clause_index:1, clause_text:'<script>x</script>', fairness:5, clarity:5, exposure:5, risk_reason:'风险', basis:'民法典第585条', suggestion:'建议', level:'高' }],",
            "    lowRiskClauses: [{ clause_index:2, clause_text:'低风险条款', reason:'无风险' }],",
            "    summary: '总结', dateText: '2026-11-24'",
            "  });",
            "  assert(blob.type.indexOf('openxmlformats') >= 0);",
            "  const buf = Buffer.from(await blob.arrayBuffer());",
            "  fs.writeFileSync(process.env.DOCX_OUT, buf);",
            "  assert(buf[0] === 0x50 && buf[1] === 0x4b);",
            "  console.log('OK');",
            "})().catch((e) => { console.error(e); process.exit(1); });",
        ]
    )
    env = os.environ.copy()
    env["DOCX_OUT"] = str(out)
    proc = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
        env=env,
    )
    assert proc.returncode == 0, proc.stderr
    assert "OK" in proc.stdout

    with zipfile.ZipFile(out) as z:
        names = set(z.namelist())
        assert "[Content_Types].xml" in names
        assert "_rels/.rels" in names
        assert "word/document.xml" in names
        assert "word/afchunk.html" in names
        document = z.read("word/document.xml").decode("utf-8")
        assert "altChunk" in document
        html = z.read("word/afchunk.html").decode("utf-8")
        assert "合同审查报告" in html
        assert "WordSection1" in html
        assert "审查视角：承租人" in html
        assert "审查日期：2026-11-24" in html
        assert "<script" not in html.lower()
        assert "<button" not in html.lower()
        assert "&lt;script&gt;" in html


def test_auth_logic():
    """本机账号纯逻辑：用户名 / 密码规则、恢复码、会话过期。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            "const sessionStore = new Map();",
            "globalThis.sessionStorage = {",
            "  getItem(key) { return sessionStore.has(key) ? sessionStore.get(key) : null; },",
            "  setItem(key, value) { sessionStore.set(key, String(value)); },",
            "  removeItem(key) { sessionStore.delete(key); },",
            "};",
            _require("auth.js"),
            "const A = globalThis.WB.Auth;",
            """
            assert.strictEqual(A.validateUsername('蒲冠宇'), '');
            assert(A.validateUsername('') !== '');
            assert(A.validateUsername('A') !== '');
            assert(A.validateUsername('a b') !== '');
            assert(A.validateUsername('a'.repeat(33)) !== '');
            assert(A.validateUsername('user-name') !== '');
            assert.strictEqual(A.validateUsername('user_name_1'), '');
            """,
            """
            assert.strictEqual(A.validatePassword('12345678'), '');
            assert(A.validatePassword('1234567') !== '');
            assert(A.validatePassword('x'.repeat(129)) !== '');
            """,
            """
            assert.strictEqual(A.normalizeRecoveryCode('abcd efgh-ijkl_mnop'), 'ABCDEFGHIJKLMNOP');
            assert.strictEqual(A.formatRecoveryCode('abcdefghijklmnop'), 'ABCD-EFGH-IJKL-MNOP');
            assert.strictEqual(A.validateRecoveryCode('ABCD-EFGH-JKLM-NPQR'), '');
            assert(A.validateRecoveryCode('SHORT') !== '');
            assert(A.validateRecoveryCode('ABCD-EFGH-JKLM-NPQ0') !== '');
            """,
            """
            const seen = new Set();
            for (let i = 0; i < 40; i++) {
              const code = A.generateRecoveryCode();
              assert(/^[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){3}$/.test(code), code);
              assert(!/[01OI]/.test(code), code);
              seen.add(code);
            }
            assert(seen.size === 40);
            """,
            """
            assert.strictEqual(A.isRecord(null), false);
            assert.strictEqual(A.isRecord({ id: 'local', username: 'x' }), false);
            """,
            """
            const session = A.createSession();
            assert(session.token.length >= 40);
            assert(A.readSession().token === session.token);
            sessionStore.set(A.SESSION_KEY, JSON.stringify({ token: 'expired', expiresAt: Date.now() - 1 }));
            assert.strictEqual(A.readSession(), null);
            assert.strictEqual(sessionStore.has(A.SESSION_KEY), false);
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_low_risk_guardrails():
    """低风险不代表无风险：提示词口径、措辞软化与确定性放行复核。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("data/rules.js"),
            _require("data/knowledge.js"),
            _require("prompts.js"),
            _require("pipeline.js"),
            "const WB = globalThis.WB;",
            """
            const evalMsgs = WB.buildEvalMessages({
              contractType: '房屋租赁合同', stanceLabel: '承租人',
              clauses: [{ index: 1, text: '押金不退' }],
              matchedRules: [], regSnippets: []
            });
            const system = evalMsgs[0].content;
            for (const phrase of ['低风险不是无风险', '按现状交付', '优先承租权', '不可抗力', '电子邮箱', '放弃优先购买权', '不得出现“无风险”']) {
              assert(system.indexOf(phrase) >= 0, '提示词缺失：' + phrase);
            }
            const reviewMsgs = WB.buildReviewMessages({
              contractType: '房屋租赁合同', stanceLabel: '承租人',
              clauses: [{ index: 1, title: 'x', text: '原文内容' }],
              findings: [],
              lowRiskClauses: [{ clause_index: 1, clause_text: '送达条款', reason: '无风险' }]
            });
            assert(reviewMsgs[0].content.indexOf('低风险理由与放行准确性') >= 0);
            assert(reviewMsgs[1].content.indexOf('"reason":"无风险"') >= 0);
            """,
            """
            assert.strictEqual(WB.softenRiskWording('主体明确，无风险。'), '主体明确，未发现明显风险。');
            assert.strictEqual(WB.softenRiskWording('完全无风险'), '未发现明显风险');
            assert.strictEqual(WB.softenRiskWording('并非无风险'), '并非无风险');
            assert.strictEqual(WB.softenRiskWording(''), '未发现明显风险');
            """,
            """
            const clauses = [
              { index: 1, title: '首部', text: '甲方：成都锦澜商业管理有限公司；乙方：成都星禾互动科技有限公司' },
              { index: 2, title: '1.2', text: '1.2 租赁房屋建筑面积为386.5平方米，具体位置及平面图见附件一。房屋按现状交付，乙方确认在签约前已实地查看并接受房屋现状。' },
              { index: 3, title: '2.3', text: '2.3 租赁期满，乙方需继续承租的，应于租赁期满前90日向甲方提出书面申请。在同等条件下，乙方享有优先承租权；双方未在期满前30日签订新合同的，视为乙方放弃优先承租权。' },
              { index: 4, title: '7.2', text: '7.2 乙方明确放弃对租赁房屋的优先购买权。' },
              { index: 5, title: '9.1', text: '9.1 因地震、洪水、火灾、战争、政府行为等不可抗力事件致使合同无法继续履行的，遭受不可抗力的一方应及时通知对方并在合理期限内提供证明，双方根据不可抗力对合同履行的影响程度协商变更或解除合同。' },
              { index: 6, title: '10.1', text: '10.1 本合同载明的地址、联系电话及电子邮箱为双方有效送达地址。一方变更联系方式的，应提前3日书面通知对方，否则按原地址寄送的文书视为送达。' },
              { index: 7, title: '11.1', text: '11.1 本合同履行过程中发生争议的，任何一方均可向租赁房屋所在地人民法院提起诉讼。' }
            ];
            const rules = WB.matchRules('房屋租赁合同', clauses);
            for (const rid of ['r_lease_as_is', 'r_lease_renewal', 'r_lease_priority_purchase', 'r_common_force_majeure', 'r_common_notice']) {
              assert(rules.some((r) => r.id === rid), '候选规则缺失：' + rid);
            }
            const check = WB.localChecks({
              clauses, findings: [],
              lowRiskClauses: clauses.map((c) => ({ clause_index: c.index, clause_text: c.text, reason: '无风险' })),
              rules
            });
            const byRule = {};
            check.findings.forEach((f) => { byRule[f.rule_id] = f; });
            assert.strictEqual(byRule.r_lease_as_is.level, '低');
            assert.strictEqual(byRule.r_lease_priority_purchase.level, '低');
            assert.strictEqual(byRule.r_lease_renewal.level, '中');
            assert.strictEqual(byRule.r_common_force_majeure.level, '中');
            assert.strictEqual(byRule.r_common_notice.level, '中');
            assert(byRule.r_common_force_majeure.risk_reason.indexOf('火灾') >= 0);
            assert(byRule.r_common_notice.risk_reason.indexOf('电子邮箱') >= 0);
            assert(check.lowRiskClauses.some((l) => l.clause_index === 7), '管辖条款应保留在低风险');
            assert(check.lowRiskClauses.every((l) => l.reason.indexOf('无风险') < 0), '低风险理由不应出现绝对措辞');
            const report = WB.renderReport({
              contractType: '房屋租赁合同', stanceLabel: '承租人', clauses,
              findings: check.findings, lowRiskClauses: check.lowRiskClauses,
              summary: 's', dateText: '2026-12-17'
            });
            assert(report.indexOf('low-note') >= 0);
            assert(report.indexOf('未发现明显问题') >= 0);
            assert(report.indexOf('不等于零风险') >= 0);
            assert(report.indexOf('按现状交付属常见安排') >= 0);
            """,
            """
            // 完整条款、明确交付清单、否定式表述都不应被误伤；已有邮箱（含脱敏占位符）不触发送达提示
            const goodClauses = [
              { index: 1, title: '不可抗力', text: '不可抗力指不能预见、不能避免且不能克服的客观情况，因一方过错引起的火灾不属于不可抗力。受影响方应在事件发生后5日内通知并提供证明，受影响部分部分或者全部免除责任，租金相应减免或履行顺延；持续超过60日可解除合同。' },
              { index: 2, title: '送达', text: '双方确认首部载明的电子邮箱为有效送达地址，适用于合同履行及诉讼阶段；邮箱：【邮箱1_abcd】。' },
              { index: 3, title: '按现状交付', text: '房屋按现状交付，具体以双方签署的《房屋交付清单》为准；主体结构及隐蔽工程瑕疵由甲方负责。' },
              { index: 4, title: '优先承租权', text: '乙方不放弃优先承租权；甲方不得以未在期满前30日签订新合同为由视为乙方放弃优先承租权。' },
              { index: 5, title: '优先购买权', text: '乙方不放弃对租赁房屋的优先购买权。' }
            ];
            const goodRules = WB.matchRules('房屋租赁合同', goodClauses);
            const goodCheck = WB.localChecks({
              clauses: goodClauses, findings: [],
              lowRiskClauses: goodClauses.map((c) => ({ clause_index: c.index, clause_text: c.text, reason: '未发现明显风险' })),
              rules: goodRules
            });
            assert.strictEqual(goodCheck.findings.length, 0, '完整条款被误报：' + JSON.stringify(goodCheck.findings));
            assert.strictEqual(goodCheck.lowRiskClauses.length, 5);
            """,
            """
            // 仅未复述法定定义、但已约定通知证明与免责后果的，只作低风险提示，不升为中风险
            const fmClauses = [
              { index: 1, title: '不可抗力', text: '因不可抗力不能履行合同的，应及时通知对方并提供证明，不承担违约责任。' }
            ];
            const fmRules = WB.matchRules('房屋租赁合同', fmClauses);
            const fmCheck = WB.localChecks({
              clauses: fmClauses, findings: [],
              lowRiskClauses: [{ clause_index: 1, clause_text: fmClauses[0].text, reason: '未发现明显风险' }],
              rules: fmRules
            });
            assert.strictEqual(fmCheck.findings.length, 1);
            assert.strictEqual(fmCheck.findings[0].rule_id, 'r_common_force_majeure');
            assert.strictEqual(fmCheck.findings[0].level, '低');
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_eval_truncation_retry():
    """评估输出被 max_tokens 截断时：识别 finish_reason=length、自动加大预算重试，并容忍字符串内裸换行。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("data/rules.js"),
            _require("data/knowledge.js"),
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            "const WB = globalThis.WB;",
            """
            const nl = String.fromCharCode(10);
            const parsed = WB.parseJSON('{"a":"line1' + nl + 'line2"}');
            assert.strictEqual(parsed.a, 'line1' + nl + 'line2');
            """,
            """
            (async () => {
              // callLLM 应透传 finish_reason，供 callJSON 判断截断
              const origFetch = globalThis.fetch;
              globalThis.fetch = async () => new Response(
                JSON.stringify({ choices: [{ message: { content: 'x' }, finish_reason: 'length' }] }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
              );
              try {
                const res = await WB.callLLM({
                  baseUrl: 'https://example.com/v1', apiKey: 'k', model: 'm',
                  messages: [{ role: 'user', content: 'hi' }]
                });
                assert.strictEqual(res.finishReason, 'length');
              } finally {
                globalThis.fetch = origFetch;
              }

              const clauseText = '第一条 租金' + nl + '乙方应于每月5日前支付租金人民币5000元，逾期应承担违约责任。';
              const contractText = clauseText + nl + '乙方逾期支付租金的，每逾期一日按应付未付款项的千分之五支付违约金。';
              let evalCalls = 0;
              const evalBudgets = [];
              WB.callLLM = async (opts) => {
                const sys = (opts.messages && opts.messages[0] && opts.messages[0].content) || '';
                if (sys.indexOf('合同条款抽取器') >= 0) {
                  return { content: JSON.stringify({ clauses: [{ index: 1, title: '第一条 租金', text: clauseText }] }), finishReason: 'stop' };
                }
                if (sys.indexOf('资深合同风险分析师') >= 0) {
                  evalCalls += 1;
                  evalBudgets.push(opts.maxTokens);
                  if (evalCalls === 1) {
                    return { content: '{"findings":[{"rule_id":"r_lease_penalty","clause_index":1,"clause_text":"第一条', finishReason: 'length' };
                  }
                  return {
                    content: JSON.stringify({
                      findings: [],
                      lowRiskClauses: [{ clause_index: 1, clause_text: clauseText, reason: '未发现明显风险' }],
                      summary: '测试'
                    }),
                    finishReason: 'stop'
                  };
                }
                if (sys.indexOf('质量审核员') >= 0) {
                  return { content: JSON.stringify({ passed: true, issues: [] }), finishReason: 'stop' };
                }
                throw new Error('unexpected system prompt: ' + sys.slice(0, 30));
              };
              const result = await WB.runPipeline({
                contractText,
                contractType: '房屋租赁合同',
                stance: 'tenant',
                stanceLabel: '承租人',
                settings: { provider: 'dashscope', baseUrl: 'https://example.com', model: 'm', apiKey: 'k' },
                masking: false,
                reviewEnabled: true
              });
              assert.strictEqual(result.ok, true);
              assert.strictEqual(evalCalls, 2, '应在截断后重试一次：' + evalCalls);
              assert.strictEqual(evalBudgets[0], 6000);
              assert(evalBudgets[1] > evalBudgets[0], '重试应加大 maxTokens：' + JSON.stringify(evalBudgets));
              assert.strictEqual(result.findings.length, 0);
              assert.strictEqual(result.lowRiskClauses.length, 1);
              console.log('OK');
            })().catch((e) => { console.error(e); process.exit(1); });
            """,
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_duplicate_family_merge():
    """同一第 X 条、同一主题（不可抗力 / 通知送达）的重复 finding 合并为一张卡片；不同条款不合并。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("data/rules.js"),
            _require("data/knowledge.js"),
            _require("prompts.js"),
            _require("llm.js"),
            _require("pipeline.js"),
            "const WB = globalThis.WB;",
            """
            const base = { fairness: 2, clarity: 3, exposure: 3, level: '中', basis: '民法典第180条' };
            const findings = [
              Object.assign({}, base, {
                rule_id: 'r_common_force_majeure', rule_name: '不可抗力条款缺失或不完整',
                clause_index: 9, clause_text: '9.1 因地震、洪水、火灾等不可抗力事件', risk_reason: '火灾未区分过错', suggestion: '明确过错除外'
              }),
              Object.assign({}, base, {
                rule_id: 'r_common_force_majeure', rule_name: '不可抗力条款缺失或不完整',
                clause_index: 9, clause_text: '9.2 因政府征收、拆迁导致无法使用', risk_reason: '未约定装修残值补偿', suggestion: '约定征收补偿归属'
              }),
              Object.assign({}, base, {
                rule_id: 'r_common_notice', rule_name: '通知送达条款缺失或不完整',
                clause_index: 10, clause_text: '10.1 合同载明的电子邮箱为有效送达地址', risk_reason: '未列明邮箱', suggestion: '列明邮箱'
              }),
              Object.assign({}, base, {
                rule_id: 'r_common_service_address', rule_name: '诉讼送达地址或电子送达未约定',
                clause_index: 10, clause_text: '10.2 交邮后第三日视为送达', risk_reason: '拟制送达风险', suggestion: '约定诉讼阶段适用'
              }),
              Object.assign({}, base, {
                rule_id: 'r_common_force_majeure', rule_name: '不可抗力条款缺失或不完整',
                clause_index: 11, clause_text: '11.1 另一条关于不可抗力的约定', risk_reason: '另一条独立缺口', suggestion: '单独修改'
              })
            ];
            const html = WB.renderReport({
              contractType: '房屋租赁合同', findings, lowRiskClauses: [],
              summary: 's', dateText: '2026-12-17'
            });
            assert.strictEqual((html.match(/class="finding-card finding-mid"/g) || []).length, 3,
              '应合并为 3 张卡片：第九条不可抗力、第十条送达、第十一条不可抗力');
            assert.strictEqual((html.match(/不可抗力条款不完整/g) || []).length, 2,
              '第九条和第十一条各一张不可抗力卡片');
            assert(html.indexOf('通知与送达约定不完整') >= 0);
            assert(html.indexOf('9.1 因地震') >= 0 && html.indexOf('9.2 因政府征收') >= 0,
              '合并后两条原文都应保留');
            assert(html.indexOf('10.1 合同载明') >= 0 && html.indexOf('10.2 交邮后') >= 0,
              '合并后两条原文都应保留');
            const word = WB.buildDocHtml({
              contractType: '房屋租赁合同', stanceLabel: '承租人', clauses: [],
              findings, lowRiskClauses: [], summary: 's', dateText: '2026-12-17'
            });
            assert.strictEqual((word.match(/class="finding finding-mid"/g) || []).length, 3,
              'Word 导出也应按 3 张卡片合并');
            assert(word.indexOf('通知与送达约定不完整') >= 0);
            assert(word.indexOf('9.1 因地震') >= 0 && word.indexOf('9.2 因政府征收') >= 0);
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_stance_party_name():
    """导出文件名主体：按审查视角从 6 类真实感合同首部提取对应的公司/人名，找不到时回退空串。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            "const fs = require('node:fs');",
            "const path = require('node:path');",
            _require("prompts.js"),
            _require("pipeline.js"),
            "const WB = globalThis.WB;",
            """
            const dir = path.join('samples', 'realistic');
            const cases = [
              ['01_房屋租赁合同_锦澜中心.txt', '房屋租赁合同', 'tenant', '成都星禾互动科技有限公司'],
              ['01_房屋租赁合同_锦澜中心.txt', '房屋租赁合同', 'landlord', '成都锦澜商业管理有限公司'],
              ['02_劳动合同_星禾科技.txt', '劳动合同', 'employee', '林知远'],
              ['02_劳动合同_星禾科技.txt', '劳动合同', 'employer', '成都星禾互动科技有限公司'],
              ['03_设备买卖合同_锐衡精密.txt', '买卖合同', 'buyer', '重庆晟远新能源有限公司'],
              ['03_设备买卖合同_锐衡精密.txt', '买卖合同', 'seller', '苏州锐衡精密设备有限公司'],
              ['04_数据平台服务合同_栖川数字.txt', '服务合同', 'client', '成都云岭食品有限公司'],
              ['04_数据平台服务合同_栖川数字.txt', '服务合同', 'provider', '成都栖川数字科技有限公司'],
              ['05_联合运营合作协议_山野里.txt', '合作协议', 'partyA', '成都星禾互动科技有限公司'],
              ['05_联合运营合作协议_山野里.txt', '合作协议', 'partyB', '重庆山野里文化传播有限公司'],
              ['06_借款合同_森屿餐饮.txt', '借款合同', 'lender', '周明远'],
              ['06_借款合同_森屿餐饮.txt', '借款合同', 'borrower', '成都森屿餐饮管理有限公司']
            ];
            for (const [file, type, stance, expected] of cases) {
              const text = fs.readFileSync(path.join(dir, file), 'utf8');
              assert.strictEqual(WB.stancePartyName(text, type, stance), expected, file + ' / ' + stance);
            }
            // 中立视角、空文本、找不到主体时返回空串，由调用方回退为视角名称
            assert.strictEqual(WB.stancePartyName('甲方：张三', '房屋租赁合同', 'neutral'), '');
            assert.strictEqual(WB.stancePartyName('', '房屋租赁合同', 'tenant'), '');
            assert.strictEqual(WB.stancePartyName('这是一份没有当事人抬头的文本', '房屋租赁合同', 'tenant'), '');
            // 半角括号和“以下简称”也能处理
            const variant = ['出租方(甲方)：上海某某科技有限公司（以下简称“甲方”）', '承租方（乙方）：李四（以下简称“乙方”）'].join(String.fromCharCode(10));
            assert.strictEqual(WB.stancePartyName(variant, '房屋租赁合同', 'tenant'), '李四');
            assert.strictEqual(WB.stancePartyName(variant, '房屋租赁合同', 'landlord'), '上海某某科技有限公司');
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_ledger_extract_realistic_milestones():
    """真实感买卖合同 / 服务合同没有“X 至 Y”期限时，按启动日 + 最晚履行节点识别日期。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            "const fs = require('node:fs');",
            "const path = require('node:path');",
            _require("ledger.js"),
            "const WB = globalThis.WB;",
            """
            const now = new Date(2026, 11, 17);
            const dir = path.join('samples', 'realistic');
            const sales = fs.readFileSync(path.join(dir, '03_设备买卖合同_锐衡精密.txt'), 'utf8');
            const saleDraft = WB.Ledger.extractDraft(sales, { contractType: '买卖合同', stance: 'buyer', now });
            assert.strictEqual(saleDraft.startDate, '2026-12-05');
            assert.strictEqual(saleDraft.endDate, '2027-02-28');
            assert(saleDraft.note.indexOf('质量保证期12个月，自终验合格之日起计算') >= 0);

            const service = fs.readFileSync(path.join(dir, '04_数据平台服务合同_栖川数字.txt'), 'utf8');
            const serviceDraft = WB.Ledger.extractDraft(service, { contractType: '服务合同', stance: 'client', now });
            assert.strictEqual(serviceDraft.startDate, '2026-12-01');
            assert.strictEqual(serviceDraft.endDate, '2027-05-15');
            assert(serviceDraft.note.indexOf('首年运维期自终验通过之日起计算，期限12个月') >= 0);

            const mixed = WB.Ledger.extractDraft(
            '项目自2026年1月1日启动。 应于2026年2月1日前支付首付款。 2026年12月31日前完成终验。',
              { contractType: '服务合同', stance: 'client', now }
            );
            assert.strictEqual(mixed.startDate, '2026-01-01');
            assert.strictEqual(mixed.endDate, '2026-12-31', '付款日期不应被当成到期日');

            const explicitEnd = WB.Ledger.extractDraft(
              '项目自2026年3月1日启动，有效期至2026年11月30日。',
              { contractType: '服务合同', stance: 'client', now }
            );
            assert.strictEqual(explicitEnd.startDate, '2026-03-01');
            assert.strictEqual(explicitEnd.endDate, '2026-11-30');

            const noteCases = [
              ['01_房屋租赁合同_锦澜中心.txt', '房屋租赁合同', 'tenant', '装修免租期 45日'],
              ['02_劳动合同_星禾科技.txt', '劳动合同', 'employee', '竞业限制 12个月'],
              ['05_联合运营合作协议_山野里.txt', '合作协议', 'partyA', '合作保证金 50,000 元'],
              ['05_联合运营合作协议_山野里.txt', '合作协议', 'partyA', '自动续期 1年，最多2次'],
              ['06_借款合同_森屿餐饮.txt', '借款合同', 'lender', '保证期间 3年'],
              ['06_借款合同_森屿餐饮.txt', '借款合同', 'lender', '提前还款补偿 1%']
            ];
            for (const [file, type, stance, needle] of noteCases) {
              const text = fs.readFileSync(path.join(dir, file), 'utf8');
              const draft = WB.Ledger.extractDraft(text, { contractType: type, stance, now });
              assert(draft.note.indexOf(needle) >= 0, file + ' 备注缺少：' + needle + ' / ' + draft.note);
            }

            const leaseText = fs.readFileSync(path.join(dir, '01_房屋租赁合同_锦澜中心.txt'), 'utf8');
            const leaseDraft = WB.Ledger.extractDraft(leaseText, {
              contractType: '房屋租赁合同', stance: 'tenant', now
            });
            assert.strictEqual(leaseDraft.amount, '26,800/月', '物业费每平方米单价不应盖过月租金');
            assert.strictEqual(leaseDraft.paymentAmount, '26800');
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout


def test_ledger_extract_generic_contract_wording():
    """非示例合同：只写期限没写截止日、中文数字期限、试用期区间、月末与闰日。"""
    node = _node()
    script = "\n".join(
        [
            "const assert = require('node:assert');",
            _require("ledger.js"),
            "const WB = globalThis.WB;",
            "const now = new Date(2026, 11, 17);",
            """
            const lease = WB.Ledger.extractDraft(
              '房屋租赁合同\\n出租人（甲方）：周岚\\n承租人（乙方）：顾北\\n租赁期限为三年，自2027年3月1日起，租金按月支付。\\n月租金为人民币6,500元。乙方支付租赁押金人民币13,000元。\\n甲方给予乙方免租期30天。租金每月5日前支付。\\n签订日期：2026年12月20日',
              { contractType: '房屋租赁合同', stance: 'tenant', now }
            );
            assert.strictEqual(lease.counterparty, '周岚');
            assert.strictEqual(lease.startDate, '2027-03-01');
            assert.strictEqual(lease.endDate, '2030-02-28');
            assert(lease.note.indexOf('期限 3年') >= 0, lease.note);
            assert(lease.note.indexOf('租赁押金 13,000 元') >= 0, lease.note);
            assert(lease.note.indexOf('装修免租期 30天') >= 0, lease.note);
            assert(lease.note.indexOf('到期日期按期限推算') >= 0, lease.note);

            const service = WB.Ledger.extractDraft(
              '技术服务合同\\n委托方（甲方）：青禾文保科技有限公司\\n受托方（乙方）：云岚软件有限公司\\n合同期限：自2027年4月15日起，为期18个月。\\n服务费总额：人民币360,000元（含税）。\\n签订日期：2027年4月1日',
              { contractType: '服务合同', stance: 'client', now }
            );
            assert.strictEqual(service.counterparty, '云岚软件有限公司');
            assert.strictEqual(service.startDate, '2027-04-15');
            assert.strictEqual(service.endDate, '2028-10-14', '开始日不应被当成到期日');
            assert(service.note.indexOf('期限 18个月') >= 0, service.note);

            const employment = WB.Ledger.extractDraft(
              '劳动合同\\n甲方（用人单位）：海盐新材料有限公司\\n乙方（劳动者）：沈知夏\\n试用期自2027年1月1日至2027年3月31日止。\\n本合同期限为3年，自2027年1月1日起。\\n月工资为人民币9,500元，试用期3个月。\\n签订日期：2026年12月20日',
              { contractType: '劳动合同', stance: 'employee', now }
            );
            assert.strictEqual(employment.startDate, '2027-01-01');
            assert.strictEqual(employment.endDate, '2029-12-31', '试用期区间不应作为合同期限');
            assert(employment.note.indexOf('期限 3年') >= 0, employment.note);

            const loan = WB.Ledger.extractDraft(
              '个人借款合同\\n甲方（出借人）：许南\\n乙方（借款人）：方予安\\n借款金额：人民币150,000元。\\n借款期限自2027年2月1日起算，共24个月，年利率6.5%。',
              { contractType: '借款合同', stance: 'lender', now }
            );
            assert.strictEqual(loan.startDate, '2027-02-01');
            assert.strictEqual(loan.endDate, '2029-01-31');
            assert(loan.note.indexOf('年利率 6.5%') >= 0, loan.note);
            assert(loan.note.indexOf('期限 24个月') >= 0, loan.note);

            const labelDate = WB.Ledger.extractDraft(
              '合作合同\\n甲方：东海文旅有限公司\\n乙方：蓝湾运营有限公司\\n合同期限 2027年6月1日，为期2年。',
              { contractType: '合作协议', stance: 'partyA', now }
            );
            assert.strictEqual(labelDate.startDate, '2027-06-01');
            assert.strictEqual(labelDate.endDate, '2029-05-31');
            assert(labelDate.note.indexOf('期限 2年') >= 0, labelDate.note);

            const explicitEnd = WB.Ledger.extractDraft(
              '设备采购合同\\n供方：北辰机电有限公司\\n需方：临江食品有限公司\\n合同总价：￥280,000元。\\n本合同自2027年1月10日起生效，有效期至2027年10月31日。\\n需方于2027年1月20日前支付预付款30%（84,000元）。',
              { contractType: '买卖合同', stance: 'buyer', now }
            );
            assert.strictEqual(explicitEnd.counterparty, '北辰机电有限公司');
            assert.strictEqual(explicitEnd.startDate, '2027-01-10');
            assert.strictEqual(explicitEnd.endDate, '2027-10-31');
            assert.strictEqual(explicitEnd.paymentDate, '2027-01-20');

            const leap = WB.Ledger.extractDraft(
              '服务合同\\n甲方（委托方）：甲科技\\n乙方（受托方）：乙数据\\n服务期限为1年，自2028年2月29日起。',
              { contractType: '服务合同', stance: 'client', now }
            );
            assert.strictEqual(leap.startDate, '2028-02-29');
            assert.strictEqual(leap.endDate, '2029-02-28');

            const perUnitLease = WB.Ledger.extractDraft(
              '房屋租赁合同\\n甲方（出租方）：甲公司\\n乙方（承租方）：乙公司\\n物业服务费按建筑面积每月每平方米18元计收，由乙方承担。\\n月租金为人民币26,800元。',
              { contractType: '房屋租赁合同', stance: 'tenant', now }
            );
            assert.strictEqual(perUnitLease.amount, '26,800/月');

            const perUnitService = WB.Ledger.extractDraft(
              '服务合同\\n甲方（委托方）：甲公司\\n乙方（受托方）：乙公司\\n服务费按18元/平方米·月计收。\\n合同总价：人民币500,000元。',
              { contractType: '服务合同', stance: 'client', now }
            );
            assert.strictEqual(perUnitService.amount, '500000', '明确合同总价应盖过按面积计收的服务费单价');

            const strongTotal = WB.Ledger.extractDraft(
              '服务合同\\n甲方（委托方）：甲公司\\n乙方（受托方）：乙公司\\n首年运维服务费100,000元，数据中台建设费760,000元。\\n本合同含税总价为人民币860,000元。',
              { contractType: '服务合同', stance: 'client', now }
            );
            assert.strictEqual(strongTotal.amount, '860000');
            """,
            "console.log('OK');",
        ]
    )
    out = subprocess.run(
        [node, "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    assert out.returncode == 0, out.stderr
    assert "OK" in out.stdout
