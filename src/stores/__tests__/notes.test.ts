import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useNotesStore } from "../notes";
import type { Note } from "../../types/note";
import type { SaveFn } from "../../composables/useAutosave";

function sampleNote(id: string, title: string): Note {
  return {
    id,
    title,
    content: `${title} content`,
    updatedAt: Date.now(),
    status: "synced",
    serverVersion: 1,
  };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useNotesStore", () => {
  it("loads notes into normalized state, keyed by id", () => {
    const store = useNotesStore();
    store.loadNotes([sampleNote("a", "Note A"), sampleNote("b", "Note B")]);

    expect(Object.keys(store.notes)).toEqual(["a", "b"]);
    expect(store.notes["a"].title).toBe("Note A");
  });

  it("keeps two open notes' autosave state COMPLETELY isolated from each other", async () => {
    const store = useNotesStore();
    store.loadNotes([sampleNote("a", "Note A"), sampleNote("b", "Note B")]);

    const saveA = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 2 });
    const saveB = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 2 });

    store.openNote("a", saveA);
    store.openNote("b", saveB);

    store.editNote("a", "Note A edited", "A content edited");
    expect(store.notes["a"].status).toBe("dirty");
    expect(store.notes["b"].status).toBe("synced");

    await vi.advanceTimersByTimeAsync(3000);
    await Promise.resolve();
    await Promise.resolve();

    expect(saveA).toHaveBeenCalledTimes(1);
    expect(saveB).not.toHaveBeenCalled();
    expect(store.notes["a"].status).toBe("synced");
    expect(store.notes["b"].status).toBe("synced");
  });

  it("syncs the autosave instance's internal state into store.notes reactively", async () => {
    const store = useNotesStore();
    store.loadNotes([sampleNote("a", "Note A")]);
    const save = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 7 });
    store.openNote("a", save);

    store.editNote("a", "Changed", "Changed content");
    expect(store.notes["a"].status).toBe("dirty");
    expect(store.notes["a"].title).toBe("Changed");

    await vi.advanceTimersByTimeAsync(3000);
    await Promise.resolve();
    await Promise.resolve();

    expect(store.notes["a"].status).toBe("synced");
    if (store.notes["a"].status === "synced") {
      expect(store.notes["a"].serverVersion).toBe(7);
    }
  });

  it("closeNote disposes the autosave instance — a pending debounced save never fires after close", async () => {
    const store = useNotesStore();
    store.loadNotes([sampleNote("a", "Note A")]);
    const save = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 2 });
    store.openNote("a", save);

    store.editNote("a", "About to close", "content");
    expect(store._openCount()).toBe(1);

    store.closeNote("a");
    expect(store._openCount()).toBe(0);
    expect(store.isOpen("a")).toBe(false);

    await vi.advanceTimersByTimeAsync(5000);
    expect(save).not.toHaveBeenCalled();
  });

  it("throws if you try to edit a note that was never opened", () => {
    const store = useNotesStore();
    store.loadNotes([sampleNote("a", "Note A")]);

    expect(() => store.editNote("a", "x", "y")).toThrow(/isn't open/);
  });

  it("openNote is idempotent", async () => {
    const store = useNotesStore();
    store.loadNotes([sampleNote("a", "Note A")]);
    const save = vi.fn<SaveFn>().mockResolvedValue({ serverVersion: 2 });

    store.openNote("a", save);
    store.openNote("a", save);

    expect(store._openCount()).toBe(1);
  });
});
