import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveAgentWorkspaceDir: vi.fn(() => "/tmp/workspace"),
  resolveDefaultAgentId: vi.fn(() => "main"),
  listPotentialConfiguredChannelIds: vi.fn(),
  loadConfig: vi.fn(),
  loadOpenClawPlugins: vi.fn(),
  loadPluginManifestRegistry: vi.fn(),
  getActivePluginRegistry: vi.fn(),
}));

vi.mock("../agents/agent-scope.js", () => ({
  resolveAgentWorkspaceDir: mocks.resolveAgentWorkspaceDir,
  resolveDefaultAgentId: mocks.resolveDefaultAgentId,
}));

vi.mock("../channels/config-presence.js", () => ({
  listPotentialConfiguredChannelIds: mocks.listPotentialConfiguredChannelIds,
}));

vi.mock("../config/config.js", () => ({
  loadConfig: mocks.loadConfig,
}));

vi.mock("../logging.js", () => ({
  createSubsystemLogger: vi.fn(() => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  })),
}));

vi.mock("../plugins/loader.js", () => ({
  loadOpenClawPlugins: mocks.loadOpenClawPlugins,
}));

vi.mock("../plugins/manifest-registry.js", () => ({
  loadPluginManifestRegistry: mocks.loadPluginManifestRegistry,
}));

vi.mock("../plugins/runtime.js", () => ({
  getActivePluginRegistry: mocks.getActivePluginRegistry,
}));

async function loadModule() {
  return await import("./plugin-registry.js");
}

describe("ensurePluginRegistryLoaded", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.loadConfig.mockReturnValue({
      plugins: { enabled: true },
      channels: {
        telegram: {
          enabled: true,
        },
      },
    });
    mocks.listPotentialConfiguredChannelIds.mockReturnValue(["telegram"]);
    mocks.loadPluginManifestRegistry.mockReturnValue({
      plugins: [
        { id: "telegram", channels: ["telegram"], origin: "bundled" },
        { id: "slack", channels: ["slack"], origin: "workspace" },
        { id: "openai", channels: [], origin: "bundled" },
      ],
    });
    mocks.getActivePluginRegistry.mockReturnValue({
      plugins: [],
      channels: [],
      tools: [],
    });
  });

  it("loads only configured channel plugins for configured-channels scope", async () => {
    const { ensurePluginRegistryLoaded } = await loadModule();

    ensurePluginRegistryLoaded({ scope: "configured-channels" });

    expect(mocks.loadOpenClawPlugins).toHaveBeenCalledWith(
      expect.objectContaining({
        onlyPluginIds: ["telegram"],
      }),
    );
  });

  it("treats explicitly enabled channel plugins as configured scope", async () => {
    mocks.listPotentialConfiguredChannelIds.mockReturnValue([]);

    const { ensurePluginRegistryLoaded } = await loadModule();

    ensurePluginRegistryLoaded({
      scope: "configured-channels",
      config: {
        plugins: {
          enabled: true,
          entries: {
            telegram: {
              enabled: true,
            },
          },
        },
      },
      workspaceDir: "/tmp/workspace",
      env: process.env,
    });

    expect(mocks.loadOpenClawPlugins).toHaveBeenCalledWith(
      expect.objectContaining({
        onlyPluginIds: ["telegram"],
      }),
    );
  });

  it("reloads when escalating from configured-channels to channels", async () => {
    mocks.getActivePluginRegistry
      .mockReturnValueOnce({
        plugins: [],
        channels: [],
        tools: [],
      })
      .mockReturnValue({
        plugins: [{ id: "telegram" }],
        channels: [{ plugin: { id: "telegram" } }],
        tools: [],
      });

    const { ensurePluginRegistryLoaded } = await loadModule();

    ensurePluginRegistryLoaded({ scope: "configured-channels" });
    ensurePluginRegistryLoaded({ scope: "channels" });

    expect(mocks.loadOpenClawPlugins).toHaveBeenCalledTimes(2);
    expect(mocks.loadOpenClawPlugins).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ onlyPluginIds: ["telegram"] }),
    );
    expect(mocks.loadOpenClawPlugins).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ onlyPluginIds: ["telegram", "slack"] }),
    );
  });

  it("skips runtime plugin loading when a scoped lookup resolves to no channels", async () => {
    mocks.listPotentialConfiguredChannelIds.mockReturnValue([]);
    mocks.loadPluginManifestRegistry.mockReturnValue({
      plugins: [{ id: "memory-core", channels: [], origin: "bundled" }],
    });

    const { ensurePluginRegistryLoaded } = await loadModule();

    ensurePluginRegistryLoaded({
      scope: "channels",
      config: {},
      workspaceDir: "/tmp/workspace",
      env: process.env,
    });

    expect(mocks.loadOpenClawPlugins).not.toHaveBeenCalled();
  });
});
