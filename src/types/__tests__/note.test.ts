import { describe, it, expect } from "vitest";
import { latestLocalText, resolveConflict, type Note } from "../note";

function conflictNote(): Note {
  return {
    id: "n1",
    title: "My title",
    content: "My content",
    updatedAt: 1000,
    status: "conflict",
    serverVersion: 8,
    serverTitle: "Server title",
    serverContent: "Server content",
    serverUpdatedAt: 2000,
  };
}

describe("resolveConflict", () => {
  it("'theirs' adopts the server version and becomes synced", () => {
    expect(resolveConflict(conflictNote(), { kind: "theirs" })).toEqual({
      id: "n1",
      title: "Server title",
      content: "Server content",
      updatedAt: 2000,
      status: "synced",
      serverVersion: 8,
    });
  });

  it("'mine' keeps local text, becomes dirty, and rebases onto the server version", () => {
    const result = resolveConflict(conflictNote(), { kind: "mine" });
    expect(result).toEqual(
      expect.objectContaining({
        title: "My title",
        content: "My content",
        status: "dirty",
        serverVersion: 8,
      }),
    );
  });

  it("'merged' uses the user's text, becomes dirty, and rebases onto the server version", () => {
    const result = resolveConflict(conflictNote(), {
      kind: "merged",
      title: "Merged title",
      content: "Merged content",
    });
    expect(result).toEqual(
      expect.objectContaining({
        title: "Merged title",
        content: "Merged content",
        status: "dirty",
        serverVersion: 8,
      }),
    );
  });

  it("drops conflict-only fields from the result", () => {
    const result = resolveConflict(conflictNote(), { kind: "mine" });
    expect(result).not.toHaveProperty("serverContent");
    expect(result).not.toHaveProperty("serverTitle");
  });

  it("throws when the note isn't in conflict", () => {
    const synced: Note = {
      id: "n1",
      title: "t",
      content: "c",
      updatedAt: 0,
      status: "synced",
      serverVersion: 1,
    };
    expect(() => resolveConflict(synced, { kind: "mine" })).toThrow(
      /isn't in conflict/,
    );
  });
});

describe("latestLocalText", () => {
  it("returns the queued edit while saving, so inputs don't revert mid-save", () => {
    const note: Note = {
      id: "n1",
      title: "In flight",
      content: "In flight content",
      updatedAt: 1,
      status: "saving",
      serverVersion: 1,
      idempotencyKey: "k",
      queuedEdit: { title: "Newer", content: "Newer content", updatedAt: 2 },
    };
    expect(latestLocalText(note)).toEqual(
      expect.objectContaining({ title: "Newer", content: "Newer content" }),
    );
  });

  it("returns the note's own text otherwise", () => {
    expect(latestLocalText(conflictNote())).toEqual(
      expect.objectContaining({ title: "My title", content: "My content" }),
    );
  });
});
