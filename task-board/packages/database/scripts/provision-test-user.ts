import {
  AdminCreateUserCommand,
  AdminGetUserCommand,
  AdminSetUserPasswordCommand,
  AdminUpdateUserAttributesCommand,
  CognitoIdentityProviderClient,
  UserNotFoundException,
  type AttributeType,
} from "@aws-sdk/client-cognito-identity-provider";
import { createClient } from "../src/client.js";
import { createUserRepository } from "../src/users.js";
import { localDatabaseUrl, userPoolRegion } from "./local-users.js";
import {
  seedTestUser,
  testUserSettings,
  type CognitoTestUser,
  type TestUserDirectory,
} from "./seed-test-user.js";

function cognitoAccount(attributes: AttributeType[] | undefined): CognitoTestUser {
  const value = (name: string) =>
    attributes?.find(({ Name }) => Name === name)?.Value;
  const sub = value("sub");
  if (!sub) {
    throw new Error("Cognito returned the test user without a sub.");
  }
  return {
    sub,
    givenName: value("given_name") ?? "",
    familyName: value("family_name") ?? "",
    emailVerified: value("email_verified") === "true",
  };
}

function cognitoDirectory(
  client: CognitoIdentityProviderClient,
  userPoolId: string,
): TestUserDirectory {
  // The pool signs in by email, so the email is the username every call takes.
  return {
    find: async (email) => {
      try {
        const user = await client.send(
          new AdminGetUserCommand({ UserPoolId: userPoolId, Username: email }),
        );
        return cognitoAccount(user.UserAttributes);
      } catch (error) {
        if (error instanceof UserNotFoundException) return undefined;
        throw error;
      }
    },
    create: async (email, password, { givenName, familyName }) => {
      const { User } = await client.send(
        new AdminCreateUserCommand({
          UserPoolId: userPoolId,
          Username: email,
          TemporaryPassword: password,
          MessageAction: "SUPPRESS",
          UserAttributes: [
            { Name: "email", Value: email },
            { Name: "email_verified", Value: "true" },
            { Name: "given_name", Value: givenName },
            { Name: "family_name", Value: familyName },
          ],
        }),
      );
      return cognitoAccount(User?.Attributes);
    },
    markEmailVerified: async (email) => {
      await client.send(
        new AdminUpdateUserAttributesCommand({
          UserPoolId: userPoolId,
          Username: email,
          UserAttributes: [{ Name: "email_verified", Value: "true" }],
        }),
      );
    },
    setPermanentPassword: async (email, password) => {
      await client.send(
        new AdminSetUserPasswordCommand({
          UserPoolId: userPoolId,
          Username: email,
          Password: password,
          Permanent: true,
        }),
      );
    },
  };
}

export async function provisionTestUser(options: {
  inputs: Readonly<Record<string, string | undefined>>;
  deployment: string | undefined;
  databaseUrl: string | undefined;
  poolId: string | undefined;
  resetExisting: boolean;
}): Promise<void> {
  const configured = testUserSettings(options.inputs, options.deployment);
  if (configured.status === "skipped") throw new Error(configured.reason);
  const databaseUrl = localDatabaseUrl(options.databaseUrl);
  const userPoolId = options.poolId?.trim();
  if (!userPoolId) throw new Error("Export the development user pool before seeding.");
  const cognito = new CognitoIdentityProviderClient({ region: userPoolRegion(userPoolId) ?? process.env.AWS_REGION });
  const { client, close } = createClient({ connectionString: databaseUrl });
  try {
    const outcome = await seedTestUser({
      settings: configured.settings,
      cognito: cognitoDirectory(cognito, userPoolId),
      users: createUserRepository(client),
      resetExisting: options.resetExisting,
    });
    if (outcome.status === "skipped") {
      throw new Error("Test account setup failed. Check the dev profile, password policy and existing identity.");
    }
    console.info("Development test account ready.", {
      createdInCognito: outcome.createdInCognito,
      createdRow: outcome.createdRow,
    });
  } finally {
    cognito.destroy();
    await close();
  }
}
