import { API_ROUTE } from "@repo/api-contract";

import JsonRequestPanel from "#/components/JsonRequestPanel";

/** The Sightline demo: a Lambda that throws inline on every call until it is fixed. */
export default function BrokenLambdaPanel() {
  return (
    <JsonRequestPanel
      title="Broken Lambda (Sightline demo)"
      description="Invokes /demo/broken, a velocity report that logs its inputs and then throws inline. Open Sightline to trace the failure, then fix it in compute/http/demo-broken/index.ts."
      note="Expected to fail with an HTTP 5xx until REPORT_WINDOW_DAYS is fixed."
      path={API_ROUTE["/demo/broken"]}
      initialPayload={"{}"}
      buttonText="Invoke broken Lambda"
    />
  );
}
