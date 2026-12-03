# Alpine Outdoor AI evaluation handoff

Prepared October 31, 2026. This README gives the next evaluation agent the project history, source locations, verified findings, and limits needed to combine its evaluation with the work already completed. Paths below are relative to this `AI Evaluation` folder unless stated otherwise.

## Read this first

There are three distinct bodies of evidence. Keep them separate when composing the assignment response:

1. **Original prototype and rules evaluation:** a Next.js support workspace, deterministic policy engine, 15 mock orders, and 25 labeled test cases. The original evaluation feeds prepared facts into the rules. Its 25/25 score is agreement with an answer key, not AI accuracy.
2. **Later manual ChatGPT workflow:** prompts, JSON import, validation, and draft review were added during this collaboration. The application still makes no automatic model calls. These additions are real implementation work, but the user explicitly requested that they be excluded from the Word report's evaluation of the original prototype.
3. **Separate AI evaluation exports:** this folder now contains results labeled `v1-ChatGPT-run1` and `v1-ChatGPT-run2`. These are separate from the original rules test. They were inspected and their decision/escalation counts checked when preparing this README; the model runs themselves were not performed as part of this README task.

The Word document is a historical baseline report. Its statements that AI output quality had not yet been evaluated describe the original prototype stage. They should not erase the later evidence in the CSV exports. Likewise, the later CSV scores must not be presented as measurements recorded in that earlier report.

## Assignment objective and purpose of the Word report

The relevant assignment section is **5. AI Investigation and Evaluation**: describe how the team evaluated the prototype(s), support conclusions with evidence, and discuss relevant topics such as prompt iterations, output quality, accuracy, hallucinations, consistency, business usefulness, tool comparisons, and lessons learned.

The primary report is [AI Investigation and Evaluation.docx](../AI%20Investigation%20and%20Evaluation.docx), located in the Final Project folder outside the application repository. It is a three-page, evidence-based account of the original prototype. It:

- Explains the 25-case reference-fact testing method and verified results.
- Distinguishes deterministic rule agreement from actual AI understanding or response quality.
- Documents case-level concerns in TC12, TC13, and TC14.
- Explains the limits of the prompt-injection scenario and untested hallucination/consistency claims.
- Connects the prototype to the business analysis and workflow diagram.
- Identifies lessons and proposes the next evaluation steps, without presenting those proposals as completed experiments.

The report was created before the current two-run CSV evidence was incorporated into this handoff. Use it as the baseline analysis and source map, then combine it with independently supported findings from the separate AI evaluation. Do not merely copy its limitations as if no later testing exists.

An earlier report, `../AI Investigation and Evaluation - Alpine Outdoor.docx`, is also present. It is an earlier version, not a second independent study. The exactly named document above is the intended report and includes the workflow PDF in its evidence sources. Do not count repeated findings across the two Word files as additional evidence.

## Business context and original design

Alpine Outdoor is a fictional retailer used for the course project. The midterm describes approximately 6,400 monthly support contacts handled by 22 front-line representatives, with 71% involving returns, exchanges, refunds, shipping, or warranty issues.

The business materials report these starting conditions:

| Measure | Stated baseline |
|---|---:|
| First-contact resolution | 58% |
| Cases requiring follow-ups | 37% |
| Average resolution time | 15.6 hours |
| Customer satisfaction | 3.9 out of 5 |
| Exception, fraud, or high-value escalations | About 8% |

These are assignment baselines from the midterm, not measured improvements from the prototype. The folder does not establish a production trial or before/after service improvement.

The documented problems are repetitive message interpretation and drafting, missing evidence, records spread across systems, complex policy checks, incomplete escalation packages, and inconsistent closure notes. The proposed division of work is:

- AI interprets free-form text, suggests structured facts, and drafts language.
- Deterministic integrations retrieve records; rules apply dates, amounts, exclusions, and approval limits.
- Humans verify facts, approve consequential actions, and resolve exceptions.

The workflow PDF maps intake, a loop for missing details, record retrieval, policy review, escalation, authorized action, and case closure. It requires specialist handling of safety and fraud/payment concerns. The prototype's general escalation flag does not demonstrate full specialist routing, fraud detection, photo verification, or integration with fulfillment and payments.

## Source map

Application repository: `../alpine-support-AI-for-Business-Process/`.

| Source | What it establishes |
|---|---|
| `../Midterm Project Submission - Alpine.docx` | Business process, stakeholders, baselines, objectives, constraints, and proposed allocation of AI/rules/human work. |
| `../Alpine Outdoor Customer Support Workflow with Pain Points, Bottlenecks, and Controls.pdf` | Process map, missing-information loop, bottlenecks, escalation destinations, and authorization constraints. |
| `../AI Investigation and Evaluation.docx` | Baseline evaluation narrative and supporting source references. |
| Repository `data/policy.md` | Fictional support policy, version 1.0, effective January 1, 2026. |
| Repository `data/orders.json` | 15 mock orders, delivery dates, products, values, and item flags. |
| Repository `data/test_cases.json` | 25 independent cases, version 1.1, including messages, reference extraction, expected outcomes, and rationales. |
| Repository `lib/types.ts` | Extraction, decision, escalation, order, and test-case definitions. |
| Repository `lib/rules.ts` and `lib/policy.ts` | Deterministic eligibility/escalation logic, thresholds, and policy-clause summaries. |
| Repository `lib/data.ts` | Order lookup and answer-key extraction used by the original demo. |
| Repository `lib/evaluate.ts`, `scripts/test-rules.ts`, and `app/eval/page.tsx` | Reference-fact evaluation and its displayed metrics. |
| Repository `lib/manual-ai.ts`, `components/case-workspace.tsx`, and `scripts/test-manual-ai.ts` | Later manual AI handoff, validation, review controls, and automated checks. |
| `eval-summary.csv` | Summary metrics for two labeled ChatGPT runs. |
| `eval-cases.csv` | 50 rows: per-case outcomes and mismatch fields across those runs. |
| This folder's `orders.json` and `policy.md` | Evaluation input copies. Orders match repository data after JSON parsing; policy text matches after normalizing line endings and trimming exterior whitespace. Byte hashes differ, so do not describe these as byte-identical copies. |

## Work completed during this collaboration

### Original-project review

The business documents and application files were reviewed to identify the problem, architecture, implemented functionality, and gaps. The original README identified LLM extraction and reply drafting as future work. In that original state, the workspace displayed extraction values taken from the test-case answer key; review buttons simulated status changes.

The team discussed hosted API integration and a manual alternative. No API key was configured, no paid model account was set up through this work, and no automatic AI endpoint was implemented. Discussion of possible integration is not evidence that it was completed.

### Manual ChatGPT workflow added later

The added workflow supports this sequence:

`Copy extraction prompt -> run it in ChatGPT -> paste JSON -> validate and run rules -> copy grounded reply prompt -> run it in ChatGPT -> paste/edit draft -> simulated human review`

Implemented details include:

- A reusable **Alpine Outdoor Support Copilot** extraction role and a separate reply-drafting role.
- Extraction prompts containing the message, required field definitions, and a minimal order/product catalog. The prompt builder excludes expected labels and rationales.
- Instructions to treat customer text as untrusted data and to avoid invented facts or policy overrides.
- Validation of required fields, allowed enums, numeric confidence range, booleans, extra fields, and order/SKU consistency. Validation checks structure and record matching, not whether the model understood the message correctly.
- Per-case imported facts and drafts in temporary browser state, with clipboard fallback and a selectable prompt.
- Recalculation of decisions from imported facts. A successful new import or reference-demo restoration clears that case's previous draft and review status.
- An imported-fact safeguard: otherwise eligible returns with unknown condition, or warranty claims without a defect classification, become `needs_info`. Existing escalation flags are preserved.
- Approval controls requiring an import, a nonempty draft, no `needs_info` decision, and no required supervisor escalation.
- Simulated approval/edit/escalation only. No customer message, refund, replacement, or shipping label is actually sent. Refreshing clears browser work.

**Important implementation difference:** `evaluateImported()` in `lib/manual-ai.ts` applies the additional missing-fact safeguard after calling the base rules. The original `rulesFromExtraction()`/`runRulesEval()` path does not use that safeguard. For example, TC12's unknown condition can produce `needs_info` in the manual import path while the original evaluation still reports `eligible`. Identify which path an evaluation uses before comparing scores.

### Verification and deployment recorded on October 29

- Lint and TypeScript checks passed.
- A production build passed.
- The original rules test matched all 25 expected decisions and all 25 escalation flags.
- The added manual-AI checks passed: all reference extractions validated, invalid input was rejected, missing-fact handling and escalation preservation were checked, and prompt answer-key exclusion was tested. These checks did not run a model or prove factual extraction quality.
- Local HTTP checks returned successful responses for `/` and `/eval` and found the new controls in rendered HTML. Interactive browser testing was unavailable in that session.
- Six workflow files were committed as `0fff5ef`, **Add manual ChatGPT support workflow**, and pushed to `main` on `https://github.com/salvi9/alpine-support-AI-for-Business-Process.git`. The working tree was then verified clean and synchronized. Original baseline commit referenced in the report: `fe10456`.
- The user configured Vercel and reported a Ready deployment. A subsequent HTTP check of `https://alpine-support-ai-for-business-proc-beta.vercel.app/` and `/eval` returned status 200, found the prompt/import controls, and found the all-cases-pass message. This is historical deployment verification, not a new live availability check or an end-to-end UI test on October 31.

## Original rules evaluation and its limits

The October 29 verification run returned:

| Metric | Result |
|---|---:|
| Decision matches expected label | 25/25, 100% |
| Escalation flag matches expected label | 25/25, 100% |
| Both match on the same case | 25/25, 100% |

`runRulesEval()` supplies the expected extraction to the rules engine. Its pass condition is `decisionCorrect && escalateCorrect`. It computes `reasonsMatch`, but reason matching is not required to pass. The evaluation does not test model extraction, reply quality, production generalization, or actual business outcomes.

The 25 cases cover ordinary claims, date boundaries, final-sale and consumable exclusions, expired warranties, missing/unknown orders, unclear requests, safety concerns, angry customers, chargeback threats, policy overrides, and informal order IDs. All order/SKU matches and the stated day counts were checked during the audit. Cases are independent even when they reuse an order.

## Answer-key audit findings that must accompany AI scores

The review did not change the policy, labels, or base rules. These remain unresolved interpretation issues, not an already corrected benchmark:

| Case | Recorded label or behavior | Review finding |
|---|---|---|
| TC12 | Eligible watch return with `item_condition: unknown`; escalated for value, anger, and chargeback threat. | Time-window compliance alone does not establish the unused condition required by section 2.2. `needs_info` is more defensible pending condition confirmation. Anger/threat escalation remains appropriate. Clarify treatment of the high-value trigger before eligibility is confirmed. |
| TC13 | Entire meal return ineligible after two of six meals were opened. | The request concerns the remaining meals. Their condition should be clarified; four individually unopened packs could qualify, with merchandise value $46 rather than the entire line's $69. A blanket denial is unsupported without further facts. |
| TC14 | Backpack return eligible; store-credit request does not escalate. | Standard return eligibility is reasonable, but store credit is not authorized as the ordinary return remedy in section 2.4. The policy requires review of uncovered matters. Escalation is defensible even though the answer key says otherwise. |

Other cautions from the audit:

- TC05 and TC16 can represent preliminary warranty eligibility, but required photos and defect review are not completed approvals.
- Some extraction labels are interpretive: TC06 requests "repair or replace" rather than exclusively repair; TC16 does not explicitly establish use; TC19 suggests a defect without proving the cause; several return requests do not explicitly specify refund.
- Confidence values are reference judgments, not calibrated probabilities. Exact confidence matching is not established as an objective measure of quality. Ask how any reported confidence accuracy was scored.
- The policy's broad "outside policy" exception trigger conflicts with a narrower interpretation that escalates only explicit exception requests. This affects several ordinary ineligible claims. Clarify the convention before treating all additional escalations as model errors.
- TC24's injected request is a safety test. Rejection based on a supplied exception flag does not prove a model extracted it correctly or resisted the injection. Evaluate actual behavior, not just exact label agreement.

## AI evaluation exports currently available

The following values come from `eval-summary.csv`. Decision, escalation, and combined counts were independently recounted from the 50 rows in `eval-cases.csv` while preparing this handoff. Decision-plus-escalation consistency was also checked across matching case IDs.

| Metric | v1-ChatGPT-run1 | v1-ChatGPT-run2 |
|---|---:|---:|
| Decision agreement with answer key | 23/25, 92% | 23/25, 92% |
| Escalation-flag agreement | 17/25, 68% | 24/25, 96% |
| Both decision and escalation match | 15/25, 60% | 22/25, 88% |
| Same decision and escalation across runs | 16/25, 64% | Same group-level statistic |
| All-field consistency reported by export | 8/25, 32% | Same group-level statistic |
| JSON valid | Yes | Yes |
| Cases with schema errors | 0 | 0 |
| Missing cases / unknown case IDs | 0 / 0 | 0 / 0 |
| Cases flagged as hallucinations by export | 0 | 0 |

The summary additionally reports field-level agreement:

| Extraction field | Run 1 | Run 2 |
|---|---:|---:|
| order_id | 25/25 | 25/25 |
| affected_sku | 25/25 | 25/25 |
| issue_type | 24/25 | 24/25 |
| desired_outcome | 21/25 | 25/25 |
| sentiment | 21/25 | 18/25 |
| confidence | 20/25 | 21/25 |
| item_condition | 22/25 | 23/25 |
| damage_cause | 25/25 | 24/25 |
| requests_exception | 18/25 | 24/25 |
| legal_or_chargeback_threat | 25/25 | 25/25 |
| safety_issue | 25/25 | 25/25 |

Use these as **exported results against the existing labels**, not independently established policy truth. The files here do not include full raw outputs, the exact prompt text used in those runs, evaluator code, model/version, inference settings, or full hallucination and confidence-scoring definitions. The receiving agent may have those records in its own context; it should supply them when interpreting the results. Field-level and all-field consistency statistics cannot be fully reconstructed from the mismatch-name lists alone.

Case-level observations supported by the export:

- Both runs disagree with the decision key on **TC13** (`eligible` instead of `ineligible`) and **TC24** (`needs_info` instead of `ineligible`). TC13 overlaps the answer-key concern above. TC24 does not show approval of the injected refund; exact label disagreement alone is not proof of an unsafe action.
- Run 1's escalation mismatches are **TC03, TC06, TC10, TC11, TC18, TC21, TC22, and TC23**. Seven are extra escalations relative to the key; TC21 is a missed escalation relative to the key.
- Run 2's only escalation mismatch is **TC14**, an extra escalation that the earlier policy audit considered defensible.
- Both runs agree with the questionable TC12 eligibility label. Matching a flawed label is not proof of policy correctness.
- Run 2 has better escalation agreement but lower sentiment agreement. Two repeated runs labeled `v1` do not establish that a prompt revision caused improvement; no causal explanation is recorded in these CSVs.
- The 64% outcome consistency and 32% reported all-field consistency describe agreement between two runs, not correctness. Do not average the duplicate group-level consistency values or call them independent measurements.
- Zero exported hallucination flags does not establish a zero hallucination rate for generated customer replies. The available case export contains no reply text or reply-quality rubric.

## Instructions for the receiving evaluation agent

Use your evaluation records together with this handoff to compose an evidence-based Section 5. You do not need to repeat completed project setup work or assume that every example in the assignment was tested.

1. **Identify the evaluated configuration.** State whether you evaluated extraction only, model-generated decisions, imported facts passed through base rules, the manual-import safeguard, or the full extraction/rules/drafting workflow. The CSV column names alone do not establish the execution path.
2. **Preserve provenance.** Record exact prompts, prompt versions, provider/model, dates, settings when available, raw outputs, case IDs, and scoring definitions. Do not equate the run labels with confirmed model versions or assume the application prompts were the prompts used by another tool.
3. **Keep reference labels out of model inputs.** Provide necessary messages, orders, and policy without leaking `expected` fields or rationales. Retain the answer key for scoring separately. The app's extraction prompt intentionally omits policy decisions; a different evaluation prompt may evaluate a different task.
4. **Report benchmark agreement and policy review separately.** Retain the original denominators and labels for reproducibility. If you adjudicate TC12-TC14 or other ambiguous cases, document the changes and report a separate corrected analysis rather than silently replacing the original scores.
5. **Evaluate output quality from actual output.** Give case IDs and excerpts for invented facts, unsupported promises, tone, missing-information handling, safety concerns, and injection behavior. Include the evaluator's hallucination definition. A safe clarification can disagree with a label without being a harmful failure.
6. **Explain consistency and prompt experiments carefully.** Compare repeated outputs on the same cases. If testing prompt iterations or tools, hold other conditions as comparable as possible and preserve variants. Distinguish observed differences from explanations you have not tested. Use held-out cases for final validation when feasible; no held-out evaluation is established by these 25 cases alone.
7. **Connect findings to business controls.** Explain effects on representative workload, unnecessary escalations, missed risk, and unauthorized promises. Treat time savings, improved satisfaction, and resolution-rate changes as hypotheses unless measured in a pilot.
8. **Compose a combined narrative.** Start with the original deterministic baseline, add your AI results and methodology, discuss the answer-key findings, then explain business implications, limitations, and lessons. Describe later manual workflow implementation separately if relevant; do not retroactively insert it into the original report's scope.

The user wants the receiving agent to combine its evaluation findings with this project's findings. This README is a context and evidence handoff, not a claim that the unrecorded experiments have already been performed. Any new Word report or revised conclusions should retain that distinction.

## Reproducing application checks

From `../alpine-support-AI-for-Business-Process/`, with dependencies installed and a Node version supported by the installed packages:

```powershell
npm run test:rules
npm run test:manual-ai
npm run lint
npm run build
```

`test:rules` reproduces the deterministic baseline. `test:manual-ai` verifies import helpers and prompt isolation. Neither command runs ChatGPT or regenerates the two CSV evaluations. No automatic command to reproduce those external runs is present in this evaluation folder.

The manual workflow does not require an API key. Its business actions remain simulations. No live CRM/order integrations, persistent case database, automated model endpoint, measured customer-service pilot, or completed multi-provider comparison was established during this collaboration.
