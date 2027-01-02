<script setup lang="ts">
import { computed } from "vue";
import { profile } from "../profile";
import { exercises } from "../exercises";
import ExperienceTimeline from "../components/ExperienceTimeline.vue";
import VisitorDialog from "../components/VisitorDialog.vue";

// First + last name initials ("John Calvin Villariza" → "JV").
const initials = computed(() => {
  const words = profile.name.trim().split(/\s+/);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
});

const stats = [
  ...profile.highlights,
  { value: String(exercises.length), label: "Interactive learning demos" },
];

const year = new Date().getFullYear();
</script>

<template>
  <div class="portfolio">
    <!-- Hero -->
    <section class="hero">
      <div class="hero-text">
        <span v-if="profile.available" class="badge">
          <span class="pulse" /> Open to opportunities
        </span>
        <p class="hello">Hi, I'm</p>
        <h1>{{ profile.name }}</h1>
        <p class="role"><span class="grad">{{ profile.role }}</span><template v-if="profile.location"> · {{ profile.location }}</template></p>
        <p class="tagline">{{ profile.tagline }}</p>

        <div class="cta">
          <RouterLink to="/lab" class="btn primary">Explore my Exercise Lab →</RouterLink>
          <a v-if="profile.resume" :href="profile.resume" download class="btn ghost">⬇ Résumé</a>
          <a href="#contact" class="btn ghost">Get in touch</a>
        </div>

        <div v-if="profile.links.length" class="socials">
          <a v-for="l in profile.links" :key="l.label" :href="l.href" target="_blank" rel="noopener" :aria-label="l.label" :title="l.label">
            <span>{{ l.icon }}</span> {{ l.label }}
          </a>
        </div>
      </div>

      <div class="avatar-wrap" aria-hidden="true">
        <div class="ring" />
        <img v-if="profile.avatar" :src="profile.avatar" alt="" class="avatar" />
        <div v-else class="avatar initials">{{ initials }}</div>
        <div class="float chip-a">⚡ TypeScript</div>
        <div class="float chip-b">🟢 Node.js</div>
        <div class="float chip-c">🤖 LLM APIs</div>
      </div>
    </section>

    <!-- Stats -->
    <section class="stats" :style="{ '--cols': stats.length }">
      <div v-for="s in stats" :key="s.label" class="stat">
        <strong>{{ s.value }}</strong>
        <span>{{ s.label }}</span>
      </div>
    </section>

    <!-- About -->
    <section class="section about">
      <div class="section-head">
        <span class="eyebrow">About me</span>
        <h2>A decade of shipping, still learning in public</h2>
      </div>
      <div class="about-grid">
        <div class="about-text">
          <p v-for="(p, i) in profile.about" :key="i">{{ p }}</p>
        </div>
        <div class="focus">
          <div v-for="f in profile.focus" :key="f.title" class="focus-card">
            <span class="focus-icon">{{ f.icon }}</span>
            <div>
              <strong>{{ f.title }}</strong>
              <p>{{ f.text }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Experience -->
    <section v-if="profile.experience.length" class="section">
      <div class="section-head">
        <span class="eyebrow">Experience</span>
        <h2>Where I've worked</h2>
      </div>
      <ExperienceTimeline :jobs="profile.experience" />
    </section>

    <!-- Education -->
    <section v-if="profile.education.length" class="section">
      <div class="section-head">
        <span class="eyebrow">Education</span>
        <h2>Academic background</h2>
      </div>
      <div class="education">
        <div v-for="e in profile.education" :key="e.degree" class="edu">
          <span class="edu-icon">🎓</span>
          <div>
            <strong>{{ e.degree }}</strong>
            <p>{{ e.school }}</p>
          </div>
          <span class="edu-period">{{ e.period }}</span>
        </div>
      </div>
    </section>

    <!-- Skills -->
    <section class="section">
      <div class="section-head">
        <span class="eyebrow">Skills</span>
        <h2>Tech I work with</h2>
      </div>
      <div class="skills">
        <div v-for="(items, group) in profile.skills" :key="group" class="skill-group">
          <h3>{{ group }}</h3>
          <div class="chips">
            <span v-for="s in items" :key="s" class="chip">{{ s }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Projects -->
    <section class="section">
      <div class="section-head">
        <span class="eyebrow">Projects</span>
        <h2>Featured work</h2>
      </div>
      <div class="projects">
        <article v-for="p in profile.projects" :key="p.title" class="project">
          <div class="project-top">
            <h3>{{ p.title }}</h3>
            <span v-if="p.internal" class="pill info">Live here</span>
          </div>
          <p>{{ p.description }}</p>
          <div class="chips">
            <span v-for="t in p.tags" :key="t" class="chip small">{{ t }}</span>
          </div>
          <div class="project-links">
            <RouterLink v-if="p.href && p.internal" :to="p.href">Open demo →</RouterLink>
            <a v-if="p.repo" :href="p.repo" target="_blank" rel="noopener">Source code ↗</a>
            <span v-if="!p.repo && !p.href" class="private">🔒 Company project · private code</span>
          </div>
        </article>
      </div>
    </section>

    <!-- Contact -->
    <section id="contact" class="contact">
      <h2>Let's build something reliable.</h2>
      <p>I'm always happy to talk about backend engineering, a role, or a project.</p>
      <a v-if="profile.email" :href="`mailto:${profile.email}`" class="email">📝 {{ profile.email }}</a>
      <div class="cta">
        <a v-for="l in profile.links" :key="l.label" :href="l.href" target="_blank" rel="noopener" class="btn primary">
          {{ l.icon }} {{ l.label }}
        </a>
        <a v-if="profile.resume" :href="profile.resume" download class="btn ghost">⬇ Download résumé</a>
      </div>
    </section>

    <footer class="footer">
      © {{ year }} {{ profile.name }} · Built with Vue 3, TypeScript & Vite
    </footer>

    <!-- Opens when the reader gets this far -->
    <VisitorDialog />
  </div>
</template>

<style scoped>
.portfolio {
  max-width: 1040px;
  margin: 0 auto;
}

/* ── Hero ── */
.hero {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 40px;
  align-items: center;
  padding: 24px 0 40px;
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ok);
  background: var(--ok-bg);
  padding: 5px 12px;
  border-radius: 999px;
  margin-bottom: 18px;
}
.pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ok);
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ok) 60%, transparent); }
  70% { box-shadow: 0 0 0 8px transparent; }
  100% { box-shadow: 0 0 0 0 transparent; }
}
.hello {
  font-size: 1.05rem;
  color: var(--text);
  margin: 0 0 4px;
}
.hero h1 {
  font-size: clamp(2.4rem, 6vw, 4rem);
  letter-spacing: -0.04em;
  line-height: 1.05;
  margin: 0 0 10px;
}
.role {
  font-size: 1.2rem;
  font-weight: 600;
  color: var(--text-h);
  margin-bottom: 16px;
}
.grad {
  background: var(--gradient);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.tagline {
  font-size: 1.05rem;
  max-width: 52ch;
  margin-bottom: 26px;
}
.cta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 11px 20px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.92rem;
  text-decoration: none;
  transition: transform 0.15s, box-shadow 0.15s, background-color 0.15s;
}
.btn.primary {
  background: var(--btn-gradient);
  color: #fff;
  box-shadow: 0 8px 20px -8px var(--accent);
}
.btn.primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 24px -8px var(--accent);
}
.btn.ghost {
  background: var(--surface);
  color: var(--text-h);
  border: 1px solid var(--border-strong);
}
.btn.ghost:hover {
  background: var(--surface-2);
}
.socials {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 24px;
}
.socials a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text);
  text-decoration: none;
  font-size: 0.88rem;
  font-weight: 500;
}
.socials a:hover {
  color: var(--accent);
}

/* Avatar */
.avatar-wrap {
  position: relative;
  justify-self: center;
  width: 260px;
  height: 260px;
}
.ring {
  position: absolute;
  inset: -14px;
  border-radius: 50%;
  background: conic-gradient(from 180deg, var(--accent), var(--accent-2), var(--accent));
  opacity: 0.25;
  filter: blur(18px);
}
.avatar {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  border: 6px solid var(--surface);
  box-shadow: var(--shadow-lg);
}
.initials {
  display: grid;
  place-items: center;
  background: var(--gradient);
  color: #fff;
  font-size: 5rem;
  font-weight: 700;
  letter-spacing: -0.04em;
}
.float {
  position: absolute;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-h);
  white-space: nowrap;
  animation: bob 4s ease-in-out infinite;
}
.chip-a { top: 12px; left: -36px; }
.chip-b { bottom: 40px; right: -40px; animation-delay: -1.3s; }
.chip-c { bottom: -6px; left: 10px; animation-delay: -2.6s; }
@keyframes bob {
  50% { transform: translateY(-6px); }
}

/* ── Stats ── */
.stats {
  display: grid;
  grid-template-columns: repeat(var(--cols, 4), 1fr);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
  margin-bottom: 64px;
  overflow: hidden;
}
.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 12px;
  text-align: center;
}
.stat + .stat {
  border-left: 1px solid var(--border);
}
.stat strong {
  font-size: 1.9rem;
  letter-spacing: -0.03em;
  color: var(--text-h);
}
.stat span {
  font-size: 0.8rem;
  color: var(--text-muted);
}

/* ── Sections ── */
.section {
  margin-bottom: 64px;
}
.section-head {
  margin-bottom: 22px;
}
.eyebrow {
  display: block;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--accent);
  margin-bottom: 6px;
}
.section-head h2 {
  font-size: clamp(1.4rem, 3vw, 1.9rem);
  letter-spacing: -0.025em;
  margin: 0;
}
.about-grid {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 28px;
}
.about-text p {
  color: var(--text-h);
  font-size: 1rem;
  line-height: 1.75;
  margin-bottom: 14px;
}
.focus {
  display: grid;
  gap: 10px;
}
.focus-card {
  display: flex;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--radius);
  background: var(--surface);
  border: 1px solid var(--border);
}
.focus-icon {
  font-size: 1.3rem;
  line-height: 1.4;
}
.focus-card strong {
  color: var(--text-h);
  font-size: 0.92rem;
}
.focus-card p {
  margin: 2px 0 0;
  font-size: 0.85rem;
}

.skills {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 14px;
}
.skill-group {
  padding: 18px;
  border-radius: var(--radius-lg);
  background: var(--surface);
  border: 1px solid var(--border);
}
.skill-group h3 {
  font-size: 0.85rem;
  margin: 0 0 12px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  font-size: 0.8rem;
  font-weight: 500;
  padding: 4px 11px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  color: var(--text-h);
}
.chip.small {
  font-size: 0.72rem;
  padding: 2px 9px;
}

.projects {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}
.project {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 22px;
  border-radius: var(--radius-lg);
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  transition: transform 0.18s, box-shadow 0.18s, border-color 0.18s;
}
.project:hover {
  transform: translateY(-3px);
  border-color: var(--accent-border);
  box-shadow: var(--shadow-lg);
}
.project-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.project h3 {
  margin: 0;
  font-size: 1.05rem;
}
.project p {
  margin: 0;
  font-size: 0.88rem;
  flex: 1;
}
.project-links {
  display: flex;
  gap: 16px;
  font-size: 0.85rem;
  font-weight: 600;
}
.project-links a {
  text-decoration: none;
}
.project-links a:hover {
  text-decoration: underline;
}

.private {
  font-weight: 500;
  color: var(--text-muted);
}

/* ── Education ── */
.education {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 12px;
}
.edu {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 18px;
  border-radius: var(--radius-lg);
  background: var(--surface);
  border: 1px solid var(--border);
}
.edu-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 12px;
  background: var(--accent-bg);
  font-size: 1.2rem;
}
.edu div {
  flex: 1;
  min-width: 0;
}
.edu strong {
  color: var(--text-h);
}
.edu p {
  margin: 2px 0 0;
  font-size: 0.85rem;
}
.edu-period {
  font-family: var(--mono);
  font-size: 0.72rem;
  color: var(--text-muted);
  white-space: nowrap;
}

/* ── Contact ── */
.contact {
  text-align: center;
  padding: 48px 24px;
  border-radius: 24px;
  border: 1px solid var(--border);
  background:
    radial-gradient(500px 200px at 50% 0%, var(--accent-bg), transparent 70%),
    var(--surface);
  margin-bottom: 32px;
}
.contact h2 {
  font-size: clamp(1.5rem, 3.5vw, 2.1rem);
  letter-spacing: -0.03em;
  margin-bottom: 8px;
}
.contact p {
  margin-bottom: 22px;
}
.email {
  display: inline-block;
  margin-bottom: 22px;
  font-size: clamp(1rem, 2.5vw, 1.25rem);
  font-weight: 600;
  color: var(--text-h);
  text-decoration: none;
  border-bottom: 2px solid var(--accent-border);
  padding-bottom: 2px;
  transition: color 0.15s, border-color 0.15s;
  word-break: break-all;
}
.email:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.contact .cta {
  justify-content: center;
}
.footer {
  text-align: center;
  font-size: 0.8rem;
  color: var(--text-muted);
  padding: 8px 0 0;
}

/* ── Responsive ── */
@media (max-width: 900px) {
  .hero {
    grid-template-columns: 1fr;
    text-align: left;
  }
  .avatar-wrap {
    order: -1;
    width: 160px;
    height: 160px;
    justify-self: start;
  }
  .initials {
    font-size: 3rem;
  }
  .float {
    display: none;
  }
  .about-grid {
    grid-template-columns: 1fr;
  }
  .stats {
    grid-template-columns: repeat(2, 1fr);
  }
  .stat:nth-child(3) {
    border-left: 0;
  }
  .stat:nth-child(n + 3) {
    border-top: 1px solid var(--border);
  }
  /* Odd count: let the last stat fill its row instead of sitting half-width. */
  .stat:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
}
</style>
