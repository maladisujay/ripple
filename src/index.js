import Resolver from "@forge/resolver";
import { kvs } from "@forge/kvs";
import { service, check } from "./service.js";
import { jira } from "./jira.js";
const resolver = new Resolver();
for (const op of [
  "open",
  "pictures",
  "picture",
  "saveDesign",
  "saveChoice",
  "saveDetails",
  "undoChoice",
  "resetSample",
]) {
  resolver.define(op, async ({ context, payload }) => {
    try {
      const issue = context.extension?.issue?.id;
      check(issue || context.moduleKey === "main-page", "denied");
      return await service(
        { store: kvs, jira, user: context.accountId, issue },
        op,
        payload,
      );
    } catch (e) {
      if (e.name === "NEEDS_AUTHENTICATION_ERR") throw e;
      return {
        error: ["invalid", "busy", "denied", "picture", "changed"].includes(
          e.message,
        )
          ? e.message
          : "busy",
      };
    }
  });
}
export const handler = resolver.getDefinitions();
