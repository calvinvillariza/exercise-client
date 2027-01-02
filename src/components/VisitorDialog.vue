<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { profile } from "../profile";
import {
  markAsked,
  sendPendingVisitor,
  submitVisitor,
  wasAsked,
} from "../composables/useVisitorOutbox";

/** Asks visitors who read to the end of the page who they are. Put it last on
 * the page: it opens when its own position scrolls into view. Optional, and
 * shown once per browser. */

// Same rule as exercise-api (visitor.helper.ts), so a mistake shows up here.
const EMAIL =
  "[A-Za-z0-9_%+\\-]+(\\.[A-Za-z0-9_%+\\-]+)*@([A-Za-z0-9\\-]+\\.)+[A-Za-z]{2,}";

const pageEnd = ref<HTMLElement>();
const dialog = ref<HTMLDialogElement>();
const form = reactive({ name: "", company: "", email: "" });
let observer: IntersectionObserver | undefined;

const open = () => {
  observer?.disconnect();
  if (wasAsked()) return; // answered in another tab meanwhile
  markAsked();
  dialog.value?.showModal();
};

const submit = () => {
  submitVisitor({
    name: form.name.trim(),
    company: form.company.trim(),
    email: form.email.trim(),
  });
  dialog.value?.close();
};

onMounted(() => {
  void sendPendingVisitor(); // left over from an earlier visit

  if (wasAsked() || typeof IntersectionObserver === "undefined") return;
  observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) open();
  });
  observer.observe(pageEnd.value!);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="pageEnd" class="page-end" aria-hidden="true" />

  <dialog
    ref="dialog"
    class="visitor"
    aria-labelledby="visitor-title"
    aria-describedby="visitor-intro"
  >
    <form @submit.prevent="submit">
      <h2 id="visitor-title">Thanks for reading! 👋</h2>
      <p id="visitor-intro">
        I'd love to know who stopped by. This is optional, and you can skip it.
      </p>

      <label for="visitor-name">Name</label>
      <input
        id="visitor-name"
        v-model="form.name"
        autofocus
        required
        maxlength="80"
        pattern=".*\S.*"
        title="Please enter your name"
        autocomplete="name"
      />

      <label for="visitor-company">Company</label>
      <input
        id="visitor-company"
        v-model="form.company"
        required
        maxlength="100"
        pattern=".*\S.*"
        title="Please enter your company"
        autocomplete="organization"
      />

      <label for="visitor-email">Email <small>(optional)</small></label>
      <input
        id="visitor-email"
        v-model="form.email"
        type="email"
        maxlength="80"
        :pattern="EMAIL"
        title="Like name@example.com"
        autocomplete="email"
      />

      <div class="privacy">
        <strong>🔒 Privacy disclaimer</strong>
        <p>
          I use these details purely for my own professional purposes: to know
          who is interested in my work and, if you leave an email, to contact
          you about it. No marketing, and I never sell them or show them
          publicly.
        </p>
        <p>
          What you enter is stored with the date in my private Salesforce
          account and deleted after 90 days. If it can't be sent right away, it
          waits in your browser.
          <template v-if="profile.email">
            To have it deleted sooner, email
            <a :href="`mailto:${profile.email}`">{{ profile.email }}</a
            >.
          </template>
        </p>
      </div>

      <div class="actions">
        <button type="button" class="ghost" @click="dialog?.close()">
          Skip
        </button>
        <button type="submit">Send</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.page-end {
  height: 1px;
}
.visitor {
  width: min(460px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  margin: auto;
  padding: 24px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow-lg);
}
.visitor::backdrop {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(2px);
}
form {
  display: flex;
  flex-direction: column;
}
h2 {
  margin: 0 0 6px;
}
p {
  margin: 0;
}
label {
  margin: 14px 0 5px;
  font-weight: 550;
}
small {
  color: var(--text-muted);
  font-weight: 400;
}
.privacy {
  margin-top: 18px;
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  font-size: 0.78rem;
  line-height: 1.5;
}
.privacy strong {
  color: var(--text-h);
}
.privacy p {
  margin-top: 6px;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
}
</style>
