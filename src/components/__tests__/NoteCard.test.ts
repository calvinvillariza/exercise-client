import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import NoteCard from "../NoteCard.vue";
import type { Note } from "../../types/note";

const synced: Note = {
  id: "n1",
  title: "Title",
  content: "Body",
  updatedAt: 0,
  status: "synced",
  serverVersion: 1,
};

describe("NoteCard", () => {
  it("emits edit with the full (title, content) pair from either field", async () => {
    const wrapper = mount(NoteCard, { props: { note: synced } });

    await wrapper.get("[data-test=title]").setValue("New title");
    await wrapper.get("[data-test=content]").setValue("New body");

    expect(wrapper.emitted("edit")).toEqual([
      ["New title", "Body"],
      ["Title", "New body"],
    ]);
  });

  it("shows the queued edit while saving, not the in-flight text", () => {
    const note: Note = {
      ...synced,
      status: "saving",
      idempotencyKey: "k",
      queuedEdit: { title: "Queued", content: "Queued body", updatedAt: 1 },
    };
    const wrapper = mount(NoteCard, { props: { note } });

    expect(wrapper.get<HTMLInputElement>("[data-test=title]").element.value).toBe("Queued");
    expect(
      wrapper.get<HTMLTextAreaElement>("[data-test=content]").element.value,
    ).toBe("Queued body");
  });

  it("disables editing and shows the resolver while in conflict", () => {
    const note: Note = {
      ...synced,
      status: "conflict",
      serverTitle: "S",
      serverContent: "S body",
      serverUpdatedAt: 0,
    };
    const wrapper = mount(NoteCard, { props: { note } });

    expect(wrapper.get("[data-test=title]").attributes("disabled")).toBeDefined();
    expect(wrapper.find("[data-test=keep-mine]").exists()).toBe(true);
  });

  it("offers retry in error state", async () => {
    const note: Note = { ...synced, status: "error", errorMessage: "boom" };
    const wrapper = mount(NoteCard, { props: { note } });

    await wrapper.get("[data-test=retry]").trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);
  });

  it("emits delete", async () => {
    const wrapper = mount(NoteCard, { props: { note: synced } });
    await wrapper.get("[data-test=delete]").trigger("click");
    expect(wrapper.emitted("delete")).toHaveLength(1);
  });
});
