export class SaveConflictError extends Error {
  serverTitle: string;
  serverContent: string;
  serverVersion: number;
  serverUpdatedAt: number;

  constructor(
    serverTitle: string,
    serverContent: string,
    serverVersion: number,
    serverUpdatedAt: number,
  ) {
    super(
      "Save rejected: the note was changed on the server since this edit was based on.",
    );
    this.name = "SaveConflictError";
    ((this.serverTitle = serverTitle), (this.serverContent = serverContent));
    this.serverVersion = serverVersion;
    this.serverUpdatedAt = serverUpdatedAt;
  }
}
