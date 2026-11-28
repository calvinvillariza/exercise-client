import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import ConflictResolver from "../ConflictResolver.vue";
import type { Note } from "../../types/note";

const note: Extract<Note, { status: "conflict" }> = {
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

describe("ConflictResolver", () => {
  it("shows both versions side by side", () => {
    const wrapper = mount(ConflictResolver, { props: { note } });
    expect(wrapper.get("[data-test=mine]").text()).toContain("My content");
    expect(wrapper.get("[data-test=theirs]").text()).toContain("Server content");
  });

  it("emits 'mine' and 'theirs' resolutions", async () => {
    const wrapper = mount(ConflictResolver, { props: { note } });
    await wrapper.get("[data-test=keep-mine]").trigger("click");
    await wrapper.get("[data-test=keep-theirs]").trigger("click");
    expect(wrapper.emitted("resolve")).toEqual([
      [{ kind: "mine" }],
      [{ kind: "theirs" }],
    ]);
  });

  it("merge starts from the local text and emits the edited result", async () => {
    const wrapper = mount(ConflictResolver, { props: { note } });
    await wrapper.get("[data-test=merge]").trigger("click");

    const title = wrapper.get<HTMLInputElement>("[data-test=merge-title]");
    expect(title.element.value).toBe("My title");

    await title.setValue("Merged title");
    await wrapper.get("[data-test=merge-content]").setValue("Merged content");
    await wrapper.get("[data-test=merge-save]").trigger("click");

    expect(wrapper.emitted("resolve")).toEqual([
      [{ kind: "merged", title: "Merged title", content: "Merged content" }],
    ]);
  });

  it("cancelling a merge emits nothing", async () => {
    const wrapper = mount(ConflictResolver, { props: { note } });
    await wrapper.get("[data-test=merge]").trigger("click");
    await wrapper.get("[data-test=merge-cancel]").trigger("click");
    expect(wrapper.emitted("resolve")).toBeUndefined();
    expect(wrapper.find("[data-test=keep-mine]").exists()).toBe(true);
  });
});
