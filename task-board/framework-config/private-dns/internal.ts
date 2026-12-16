import { applicationVpc as applicationVpc } from "../networks/application";
import { definePrivateHostedZone } from "aws-studio/config";

export const internalPrivateZone = definePrivateHostedZone({ id: "internal", name: "internal.example.test", vpcs: [applicationVpc], records: [], enabled: false });
