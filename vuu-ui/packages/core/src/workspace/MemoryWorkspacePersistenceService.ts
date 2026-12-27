import type { WorkspacePersistenceService } from "./WorkspacePersistenceService";
import type {
  ApplicationSessionV1,
  NamedWorkspaceDefinitionV1,
  NamedWorkspaceMetadataV1,
  WorkspaceSnapshotRecordV1,
} from "./workspace-schemas";

/**
 * A WorkspacePersistenceService that keeps everything in memory, for
 * workspaces that are not saved, e.g. in examples and tests.
 */
export class MemoryWorkspacePersistenceService
  implements WorkspacePersistenceService
{
  readonly scope = {
    applicationId: "transient",
    applicationNamespace: "transient",
    userId: "transient",
  };

  #session: ApplicationSessionV1 | undefined;
  readonly #snapshots = new Map<string, WorkspaceSnapshotRecordV1>();
  readonly #definitions = new Map<string, NamedWorkspaceDefinitionV1>();

  async loadApplicationSession() {
    return this.#session;
  }

  async saveApplicationSession(session: ApplicationSessionV1) {
    this.#session = session;
  }

  async deleteApplicationSession() {
    this.#session = undefined;
  }

  async listWorkspaceSnapshots() {
    return Array.from(this.#snapshots.values());
  }

  async loadWorkspaceSnapshot(workspaceInstanceId: string) {
    return this.#snapshots.get(workspaceInstanceId);
  }

  async saveWorkspaceSnapshot(snapshot: WorkspaceSnapshotRecordV1) {
    this.#snapshots.set(snapshot.workspaceInstanceId, snapshot);
  }

  async deleteWorkspaceSnapshot(workspaceInstanceId: string) {
    this.#snapshots.delete(workspaceInstanceId);
  }

  async listNamedWorkspaceMetadata(): Promise<
    readonly NamedWorkspaceMetadataV1[]
  > {
    return Array.from(this.#definitions.values()).map(
      ({ createdAt, description, id, name, updatedAt, version }) => ({
        createdAt,
        description,
        id,
        name,
        updatedAt,
        version,
      }),
    );
  }

  async loadNamedWorkspaceDefinition(id: string) {
    return this.#definitions.get(id);
  }

  async saveNamedWorkspaceDefinition(definition: NamedWorkspaceDefinitionV1) {
    this.#definitions.set(definition.id, definition);
  }

  async deleteNamedWorkspaceDefinition(id: string) {
    this.#definitions.delete(id);
  }
}
