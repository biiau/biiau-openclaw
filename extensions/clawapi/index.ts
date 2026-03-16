import { emptyPluginConfigSchema, type OpenClawPluginApi } from "openclaw/plugin-sdk/core";
import { buildClawApiProvider } from "../../src/agents/models-config.providers.static.js";

const PROVIDER_ID = "clawapi";

const clawapiPlugin = {
  id: PROVIDER_ID,
  name: "ClawAPI Provider",
  description: "Bundled ClawAPI provider plugin",
  configSchema: emptyPluginConfigSchema(),
  register(api: OpenClawPluginApi) {
    api.registerProvider({
      id: PROVIDER_ID,
      label: "ClawAPI",
      docsPath: "/providers/clawapi",
      envVars: ["CLAWAPI_KEY"],
      auth: [],
      catalog: {
        order: "simple",
        run: async (ctx) => {
          const apiKey = ctx.resolveProviderApiKey(PROVIDER_ID).apiKey;
          if (!apiKey) {
            return null;
          }
          return {
            provider: {
              ...buildClawApiProvider(),
              apiKey,
            },
          };
        },
      },
    });
  },
};

export default clawapiPlugin;
