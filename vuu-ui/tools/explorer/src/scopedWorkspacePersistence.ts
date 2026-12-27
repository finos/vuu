import {
  type ApplicationSessionV1,
  LocalWorkspacePersistenceService,
  type NamedWorkspaceDefinitionV1,
  type NamedWorkspaceMetadataV1,
  type UserPersistenceScope,
  type WorkspacePersistenceService,
  type WorkspaceSnapshotRecordV1,
} from "@vuu-ui/core/workspace";

/**
 * Where a workspace is kept: for the app in every environment, or for the
 * app in this environment only.
 */
export type WorkspaceScope = "app" | "environment";

export interface ScopedWorkspacePersistenceOptions {
  /** The application the Vuu server serves. Without it, kept per user only. */
  app?: string;
  applicationId: string;
  /** Without it, every workspace is kept for the app. */
  environment?: string;
  /** Prefixes the app's and the environment's storage. */
  namespace: string;
  userId: string;
  /** Default localStorage. */
  storage?: Storage;
}

/**
 * Keeps workspaces for an app deployed in several environments, whose Vuu
 * servers have the same tables. A workspace is kept either for the app,
 * and so seen in every environment, or for the app in this environment
 * only. New workspaces are kept for the app. Which workspaces are open is
 * kept per environment.
 */
export class ScopedWorkspacePersistenceService
  implements WorkspacePersistenceService
{
  readonly scope: UserPersistenceScope;
  readonly #app: LocalWorkspacePersistenceService;
  readonly #environment: LocalWorkspacePersistenceService | undefined;
  readonly #scopes = new Map<string, WorkspaceScope>();
  readonly #listeners = new Set<() => void>();
  #version = 0;

  constructor({
    app,
    applicationId,
    environment,
    namespace,
    storage = localStorage,
    userId,
  }: ScopedWorkspacePersistenceOptions) {
    const appNamespace = app ? `${namespace}:${app}` : namespace;
    this.#app = new LocalWorkspacePersistenceService(
      { applicationId, applicationNamespace: appNamespace, userId },
      storage,
    );
    this.#environment = environment
      ? new LocalWorkspacePersistenceService(
          {
            applicationId,
            applicationNamespace: `${appNamespace}:${environment}`,
            userId,
          },
          storage,
        )
      : undefined;
    this.scope = (this.#environment ?? this.#app).scope;
  }

  /** Whether a workspace can be kept for this environment only. */
  get hasEnvironment() {
    return this.#environment !== undefined;
  }

  /** Where the workspace is kept. */
  scopeOf(id: string): WorkspaceScope {
    return this.#scopes.get(id) ?? "app";
  }

  /** Changes on each change of scope, for useSyncExternalStore. */
  get version() {
    return this.#version;
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** Moves the workspace to be kept for the app, or this environment only. */
  async setScope(id: string, scope: WorkspaceScope) {
    const environmentStore = this.#environment;
    if (!environmentStore || this.scopeOf(id) === scope) return;
    const [from, to] =
      scope === "app"
        ? [environmentStore, this.#app]
        : [this.#app, environmentStore];
    // Saves made while moving go to the new store.
    this.#setScope(id, scope);
    const definition = await from.loadNamedWorkspaceDefinition(id);
    if (definition) {
      const saved = await to.loadNamedWorkspaceDefinition(id);
      if (!saved || saved.updatedAt < definition.updatedAt) {
        await to.saveNamedWorkspaceDefinition(definition);
      }
    }
    await from.deleteNamedWorkspaceDefinition(id);
  }

  #setScope(id: string, scope: WorkspaceScope) {
    if (scope === "app") {
      this.#scopes.delete(id);
    } else {
      this.#scopes.set(id, scope);
    }
    this.#changed();
  }

  #changed() {
    this.#version += 1;
    for (const listener of this.#listeners) listener();
  }

  /** Which tabs are open, and their state: per environment. */
  get #session() {
    return this.#environment ?? this.#app;
  }

  loadApplicationSession(): Promise<ApplicationSessionV1 | undefined> {
    return this.#session.loadApplicationSession();
  }

  saveApplicationSession(session: ApplicationSessionV1): Promise<void> {
    return this.#session.saveApplicationSession(session);
  }

  deleteApplicationSession(): Promise<void> {
    return this.#session.deleteApplicationSession();
  }

  listWorkspaceSnapshots(): Promise<readonly WorkspaceSnapshotRecordV1[]> {
    return this.#session.listWorkspaceSnapshots();
  }

  loadWorkspaceSnapshot(
    workspaceInstanceId: string,
  ): Promise<WorkspaceSnapshotRecordV1 | undefined> {
    return this.#session.loadWorkspaceSnapshot(workspaceInstanceId);
  }

  saveWorkspaceSnapshot(snapshot: WorkspaceSnapshotRecordV1): Promise<void> {
    return this.#session.saveWorkspaceSnapshot(snapshot);
  }

  deleteWorkspaceSnapshot(workspaceInstanceId: string): Promise<void> {
    return this.#session.deleteWorkspaceSnapshot(workspaceInstanceId);
  }

  async listNamedWorkspaceMetadata(): Promise<
    readonly NamedWorkspaceMetadataV1[]
  > {
    const forApp = await this.#app.listNamedWorkspaceMetadata();
    const forEnvironment =
      (await this.#environment?.listNamedWorkspaceMetadata()) ?? [];
    for (const { id } of forEnvironment) {
      this.#scopes.set(id, "environment");
    }
    this.#changed();
    const environmentIds = new Set(forEnvironment.map(({ id }) => id));
    return [
      ...forApp.filter(({ id }) => !environmentIds.has(id)),
      ...forEnvironment,
    ];
  }

  #storeOf(id: string) {
    return this.scopeOf(id) === "environment" && this.#environment
      ? this.#environment
      : this.#app;
  }

  async loadNamedWorkspaceDefinition(
    id: string,
  ): Promise<NamedWorkspaceDefinitionV1 | undefined> {
    return (
      (await this.#storeOf(id).loadNamedWorkspaceDefinition(id)) ??
      (await this.#app.loadNamedWorkspaceDefinition(id)) ??
      (await this.#environment?.loadNamedWorkspaceDefinition(id))
    );
  }

  saveNamedWorkspaceDefinition(
    definition: NamedWorkspaceDefinitionV1,
  ): Promise<void> {
    return this.#storeOf(definition.id).saveNamedWorkspaceDefinition(
      definition,
    );
  }

  async deleteNamedWorkspaceDefinition(id: string): Promise<void> {
    await this.#app.deleteNamedWorkspaceDefinition(id);
    await this.#environment?.deleteNamedWorkspaceDefinition(id);
    if (this.#scopes.delete(id)) {
      this.#changed();
    }
  }
}
