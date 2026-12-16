import assert from "node:assert/strict";

// Only for a pristine template. Applications retain the framework's strict gate.
export function checkTemplate(record, exit, report) {
  assert.deepEqual(record, { version: 3, client: null, prisma: null, bindings: { api: null, client: null }, proofs: {} });
  assert.equal(exit, 1);
  assert.equal(report.outcome, "pending");
  const stages = [
    ["database", "verified", ["database/compiled-emitted"], []],
    ["api", "stale", ["api/behavior-types-schema"], ["PROOF_REVIEW_REQUIRED", "MODEL_REVIEW_REQUIRED", "REVIEW_BINDING_MISMATCH"]],
    ["codegen", "blocked", ["codegen/schema-documents-outputs"], ["PROOF_PREDECESSOR_REQUIRED", "PROOF_REVIEW_REQUIRED"]],
    ["client", "blocked", ["client/cache-transport", "consumers/types", "integration/persisted-limits"],
      ["PROOF_PREDECESSOR_REQUIRED", "PROOF_REVIEW_REQUIRED", "CLIENT_SURFACE_REVIEW_REQUIRED", "REVIEW_BINDING_MISMATCH"]],
  ];
  assert.equal(report.stages.length, stages.length);
  for (const [i, stage] of report.stages.entries()) {
    const [name, status, checks, diagnostics] = stages[i];
    assert.equal(stage.stage, name);
    assert.equal(stage.status, status);
    assert.ok(stage.current);
    assert.equal(stage.recorded, null);
    assert.deepEqual(stage.checks.map(check => [check.id, check.outcome]), checks.map(id => [id, "passed"]));
    assert.deepEqual(stage.diagnostics.map(item => item.code).sort(), diagnostics.sort());
  }
}
