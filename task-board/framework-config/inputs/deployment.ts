import {
  defineInputs,
  input,
  type CloudMode,
} from "aws-studio/config";

/**
 * The application's deployment settings: what decides how a graph is built — its
 * domains, mail and retention — rather than what a workload reads. The deployment's
 * name is not among them: cdk-app/cdk.json names it (`framework:app`, `framework:targets`).
 *
 * Declared with the catalog's own builders and resolved by its resolver, so each
 * reads the selected inputs file exactly as every workload input does: `-c`
 * context, then the file, then the default here. The shell is never read for
 * them. Studio lists them as owned rows in both inputs files.
 *
 * Declared for both graphs on purpose: aws-studio/cdk/deployment refuses or ignores a
 * development setting in production out loud, which a setting the production
 * graph never read could not do.
 */
export const deploymentInputs = (mode: CloudMode) =>
  defineInputs(
    {
      localDevUrl: input
        .fromEnv("LOCAL_DEV_URL", { managedBy: "framework" })
        .default("http://localhost:3000")
        .note(
          "Local frontend URL and dev-server port, for example http://localhost:3100. Also trusted for sign-in callbacks and CORS. Restart local runtime after changing it; deploy development resources to update Cognito callbacks.",
        ),
      skipEmailVerification: input
        .fromEnv("SKIP_EMAIL_VERIFICATION", { managedBy: "framework" })
        .enum("true", "false")
        .default("false")
        .note(
          "Development only: confirm new users without a code. A production deployment refuses true.",
        ),
      cognitoSesFromEmail: input
        .fromEnv("COGNITO_SES_FROM_EMAIL", { managedBy: "framework" })
        .note(
          "Verified SES sender for Cognito mail; without one, Cognito's own sender sends about 50 a day.",
        ),
      cognitoSesFromName: input
        .fromEnv("COGNITO_SES_FROM_NAME", { managedBy: "framework" })
        .note("Sender display name; requires COGNITO_SES_FROM_EMAIL."),
      cognitoSesRegion: input
        .fromEnv("COGNITO_SES_REGION", { managedBy: "framework" })
        .note("Region of the SES identity; requires COGNITO_SES_FROM_EMAIL."),
      retainStatefulResources: input
        .fromEnv("RETAIN_STATEFUL_RESOURCES", { managedBy: "framework" })
        .enum("true", "false")
        .default("false")
        .note(
          "Fallback retention and deletion protection; a stateful input's own policy takes precedence.",
        ),
      useFrontendCustomDomain: input
        .fromEnv("USE_FRONTEND_CUSTOM_DOMAIN", { managedBy: "framework" })
        .enum("true", "false")
        .default("true")
        .note(
          "Production only: serve FRONTEND_URL; false keeps the generated CloudFront URL.",
        ),
      frontendUrl: input
        .fromEnv("FRONTEND_URL", { managedBy: "framework" })
        .note(
          "Production frontend URL; requires FRONTEND_CLOUDFRONT_CERTIFICATE_ARN.",
        ),
      frontendCloudFrontCertificateArn: input
        .fromEnv("FRONTEND_CLOUDFRONT_CERTIFICATE_ARN", { managedBy: "framework" })
        .note(
          "ACM certificate in us-east-1, in the deployment account, for FRONTEND_URL.",
        ),
      prodUrl: input
        .fromEnv("PROD_URL", { managedBy: "framework" })
        .note("Deprecated spelling of FRONTEND_URL."),
      prodCloudFrontCertificateArn: input
        .fromEnv("PROD_CLOUDFRONT_CERTIFICATE_ARN", { managedBy: "framework" })
        .note("Deprecated spelling of FRONTEND_CLOUDFRONT_CERTIFICATE_ARN."),
      useCognitoCustomDomain: input
        .fromEnv("USE_COGNITO_CUSTOM_DOMAIN", { managedBy: "framework" })
        .enum("true", "false")
        .default("true")
        .note("Production only: serve the hosted UI from COGNITO_DOMAIN_NAME."),
      cognitoDomainName: input
        .fromEnv("COGNITO_DOMAIN_NAME", { managedBy: "framework" })
        .note("Production hosted-UI domain; requires its certificate."),
      cognitoDomainCertificateArn: input
        .fromEnv("COGNITO_DOMAIN_CERTIFICATE_ARN", { managedBy: "framework" })
        .note(
          "ACM certificate in us-east-1, in the deployment account, for COGNITO_DOMAIN_NAME.",
        ),
    },
    { mode },
  );
