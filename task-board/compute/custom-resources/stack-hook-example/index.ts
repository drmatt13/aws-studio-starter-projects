import type { CustomResourceEvent } from "aws-studio/config";

export const lambdaHandler = async (event: CustomResourceEvent): Promise<void> => {
  const { mode, operationId } = event;
  switch (event.operation) {
    case "create":
      console.info("Stack create hook ran.", { mode, operationId });
      return;
    case "modify":
      console.info("Stack modify hook ran.", { mode, operationId });
      return;
    case "delete":
      console.info("Stack delete hook ran.", { mode, operationId });
      return;
  }
};
