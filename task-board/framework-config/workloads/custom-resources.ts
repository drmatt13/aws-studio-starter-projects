import { applicationVpc as applicationVpc } from "../networks/application";
import type { FrameworkCustomResources } from "aws-studio/config";

export const customResources = {
  "stack-hook-example": { vpc: applicationVpc, subnet: "isolated" },
} satisfies FrameworkCustomResources;
