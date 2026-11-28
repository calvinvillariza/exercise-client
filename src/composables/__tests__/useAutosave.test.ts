// src/composables/__tests__/useAutosave.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { useAutosave, type SaveFn } from "../useAutosave";
import { SaveConflictError } from "../errors";
import type { Note } from "../../types/note";

function makeInitialNote(): Note {
  return {
    id: "note-1",
    title: "Original title",
    content: "Original content",
    updatedAt: Date.now(),
    status: "synced",
    serverVersion: 1,
  };
}

function mountAutosave(save: SaveFn) {
  let api!: ReturnType<typeof useAutosave>;
  const wrapper = mount(
    defineComponent({
      setup() {
        api = useAutosave(makeInitialNote(), save);
        return () => h("div");
      },
    }),
  );
  return { wrapper, api: api! };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useAutosave", () => {
  it("does not save immediately on edit — waits for the debounce window", async () => {
    const save = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 2 });
    const { api } = mountAutosave(save);

    api.edit("New title", "New content");
    expect(api.note.value.status).toBe("dirty");
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2999);
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("resets the debounce timer on rapid successive edits", async () => {
    const save = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 2 });
    const { api } = mountAutosave(save);

    api.edit("v1", "v1");
    await vi.advanceTimersByTimeAsync(2000);
    api.edit("v2", "v2");
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ title: "v2", content: "v2" }),
    );
  });

  it("transitions dirty -> saving -> synced on a successful save with no further edits", async () => {
    const save = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 5 });
    const { api } = mountAutosave(save);

    api.edit("Final title", "Final content");
    await vi.advanceTimersByTimeAsync(3000);
    await Promise.resolve();
    await Promise.resolve();

    expect(api.note.value.status).toBe("synced");
    if (api.note.value.status === "synced") {
      expect(api.note.value.serverVersion).toBe(5);
    }
  });

  it("queues an edit made WHILE a save is in flight, then saves it immediately once the first save resolves", async () => {
    let resolveFirstSave!: (result: { serverVersion: number }) => void;
    const save = vi.fn<SaveFn>().mockImplementation(() => {
      return new Promise((resolve) => {
        resolveFirstSave = resolve;
      });
    });

    const { api } = mountAutosave(save);

    api.edit("First edit", "First edit content");
    await vi.advanceTimersByTimeAsync(3000);

    expect(api.note.value.status).toBe("saving");
    expect(save).toHaveBeenCalledTimes(1);

    api.edit("Second edit", "Second edit content");

    expect(api.note.value.status).toBe("saving");
    if (api.note.value.status === "saving") {
      expect(api.note.value.queuedEdit).toEqual(
        expect.objectContaining({
          title: "Second edit",
          content: "Second edit content",
        }),
      );
    }

    expect(save).toHaveBeenCalledTimes(1);

    resolveFirstSave({ serverVersion: 2 });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: "Second edit",
        content: "Second edit content",
      }),
    );
  });

  it("moves to error state on save failure, and retry() re-attempts the save", async () => {
    const save = vi
      .fn<SaveFn>()
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce({ serverVersion: 9 });

    const { api } = mountAutosave(save);

    api.edit("Retry me", "Retry me content");
    await vi.advanceTimersByTimeAsync(3000);
    await Promise.resolve();
    await Promise.resolve();

    expect(api.note.value.status).toBe("error");
    if (api.note.value.status === "error") {
      expect(api.note.value.errorMessage).toBe("network down");
    }

    api.retry();
    expect(api.note.value.status).toBe("dirty");

    await vi.advanceTimersByTimeAsync(3000);
    await Promise.resolve();
    await Promise.resolve();

    expect(save).toHaveBeenCalledTimes(2);
    expect(api.note.value.status).toBe("synced");
  });

  it("clears the pending debounce timer on unmount", async () => {
    const save = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 2 });
    const { wrapper, api } = mountAutosave(save);

    api.edit("About to unmount", "content");
    wrapper.unmount();

    await vi.advanceTimersByTimeAsync(5000);
    expect(save).not.toHaveBeenCalled();
  });

  it("keeps an edit queued during an in-flight save when that save hits a conflict", async () => {
    let rejectSave!: (err: Error) => void;
    const save = vi.fn<SaveFn>().mockImplementation(
      () => new Promise((_resolve, reject) => (rejectSave = reject)),
    );
    const { api } = mountAutosave(save);

    api.edit("First edit", "First edit content");
    await vi.advanceTimersByTimeAsync(3000);
    api.edit("Queued edit", "Queued edit content");

    rejectSave(new SaveConflictError("Server title", "Server content", 5, 123));
    await vi.advanceTimersByTimeAsync(0);

    const note = api.note.value;
    expect(note.status).toBe("conflict");
    if (note.status === "conflict") {
      expect(note.title).toBe("Queued edit");
      expect(note.content).toBe("Queued edit content");
      expect(note.serverTitle).toBe("Server title");
      expect(note.serverContent).toBe("Server content");
      expect(note.serverVersion).toBe(5);
    }
  });

  describe("resolveConflict", () => {
    async function mountInConflict() {
      let call = 0;
      const save = vi.fn<SaveFn>().mockImplementation(() => {
        call++;
        return call === 1
          ? Promise.reject(
              new SaveConflictError("Server title", "Server content", 5, 123),
            )
          : Promise.resolve({ serverVersion: 6 });
      });
      const mounted = mountAutosave(save);
      mounted.api.edit("Mine", "Mine content");
      await vi.advanceTimersByTimeAsync(3000);
      expect(mounted.api.note.value.status).toBe("conflict");
      return { ...mounted, save };
    }

    it("'mine' saves the local text based on the SERVER version, and syncs", async () => {
      const { api, save } = await mountInConflict();

      api.resolveConflict({ kind: "mine" });
      expect(api.note.value.status).toBe("dirty");

      await vi.advanceTimersByTimeAsync(3000);

      expect(save).toHaveBeenCalledTimes(2);
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: "Mine", serverVersion: 5 }),
      );
      expect(api.note.value).toEqual(
        expect.objectContaining({ status: "synced", serverVersion: 6 }),
      );
    });

    it("'merged' saves the merged text based on the server version", async () => {
      const { api, save } = await mountInConflict();

      api.resolveConflict({ kind: "merged", title: "M", content: "M content" });
      await vi.advanceTimersByTimeAsync(3000);

      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: "M", content: "M content", serverVersion: 5 }),
      );
      expect(api.note.value.status).toBe("synced");
    });

    it("'theirs' adopts the server text without saving", async () => {
      const { api, save } = await mountInConflict();

      api.resolveConflict({ kind: "theirs" });
      await vi.advanceTimersByTimeAsync(3000);

      expect(save).toHaveBeenCalledTimes(1);
      expect(api.note.value).toEqual(
        expect.objectContaining({
          status: "synced",
          title: "Server title",
          content: "Server content",
          serverVersion: 5,
        }),
      );
    });

    it("lets the user edit again after resolving", async () => {
      const { api } = await mountInConflict();
      api.resolveConflict({ kind: "theirs" });
      expect(() => api.edit("New", "New content")).not.toThrow();
      expect(api.note.value.status).toBe("dirty");
    });

    it("is a silent no-op when the note isn't in conflict, or after dispose", async () => {
      const save = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 2 });
      const { api } = mountAutosave(save);

      api.resolveConflict({ kind: "mine" });
      expect(api.note.value.status).toBe("synced");

      api.dispose();
      expect(() => api.resolveConflict({ kind: "mine" })).not.toThrow();
    });
  });
});
