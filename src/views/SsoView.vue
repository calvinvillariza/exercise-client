<script setup lang="ts">
import ExercisePage from "../components/ExercisePage.vue";
import { API_URL } from "../config";

// The IdP only accepts the redirect URI registered for this client, which is
// hard-coded to localhost:8686 in exercise-api. Any other host breaks the flow.
const onLocalhost = new URL(API_URL).hostname === "localhost";

const STEPS = [
  { who: "You → API", what: "Click Log in. The API creates a random state, nonce and PKCE code verifier, and keeps them." },
  { who: "API → Identity Provider", what: "Your browser is redirected to the IdP's /authorize page with a code challenge (a hash of the verifier)." },
  { who: "Identity Provider → API", what: "You \"log in\" (the mock approves automatically). The IdP redirects back with a one-time code." },
  { who: "API → Identity Provider", what: "The API exchanges the code plus the original code verifier for tokens. Only the party that started the flow can do this." },
  { who: "API", what: "Checks the ID token's signature against the IdP's public keys (JWKS), plus issuer, audience and nonce." },
  { who: "API → You", what: "Creates a session and sets an httpOnly cookie. The tokens stay on the server, where browser JavaScript can't reach them." },
  { who: "API → Resource API", what: "The profile page calls a separate API with the access token. That API verifies the token itself." },
];
</script>

<template>
  <ExercisePage
    title="SSO / OIDC Login"
    group="Security"
    :endpoints="['POST /api/exercise/login', 'GET /api/exercise/callback', 'GET /api/exercise/profile', 'GET /api/exercise/logout']"
  >
    <template #definition>
      <p>
        <strong>Single sign-on</strong> means your app never sees a password.
        It sends you to a trusted <em>identity provider</em> (like Okta,
        Auth0 or Google), and that provider vouches for who you are.
        <strong>OpenID Connect (OIDC)</strong> is the standard protocol for
        this.
      </p>
      <p>
        <strong>PKCE</strong> adds a secret only your app knows, so a stolen
        login code is useless to anyone else.
      </p>
    </template>

    <template #demo>
      <ol class="steps">
        <li v-for="(s, i) in STEPS" :key="i">
          <span class="num">{{ i + 1 }}</span>
          <div>
            <strong>{{ s.who }}</strong>
            <p>{{ s.what }}</p>
          </div>
        </li>
      </ol>

      <p v-if="!onLocalhost" class="error">
        This demo only works when the API is reached at <code>localhost:8686</code>
        (the registered redirect URI). Open this app via <code>localhost</code>.
      </p>

      <p class="muted">
        First start the two mock services in exercise-api:
        <code>node external/idp-server.js</code> and
        <code>node external/resource-api-server.js</code>.
      </p>

      <div class="row">
        <!-- A real form POST navigation, since the flow starts with a POST + redirect chain -->
        <form :action="`${API_URL}/api/exercise/login`" method="post" target="_blank">
          <button type="submit" :disabled="!onLocalhost">Log in (opens a new tab)</button>
        </form>
        <a :href="`${API_URL}/api/exercise/profile`" target="_blank" rel="noopener">View profile</a>
        <a :href="`${API_URL}/api/exercise/logout`" target="_blank" rel="noopener">Log out</a>
      </div>
    </template>

    <template #takeaways>
      <ul>
        <li><strong>state</strong> blocks forged callbacks (CSRF). <strong>nonce</strong> blocks replayed ID tokens.</li>
        <li>Never trust a token without verifying its signature and claims yourself.</li>
        <li>Session in an httpOnly cookie, tokens on the server: an XSS bug can't steal them.</li>
        <li>The resource API verifies tokens locally with the IdP's public keys, so it doesn't call the IdP on every request.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.steps {
  list-style: none;
  padding: 0;
  margin: 0 0 16px;
  display: grid;
  gap: 8px;
}
.steps li {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.steps p {
  margin: 0;
  color: var(--text-h);
  font-size: 0.9rem;
}
.steps strong {
  font-size: 0.8rem;
  color: var(--accent);
}
.num {
  flex: none;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--accent-bg);
  color: var(--accent);
  display: grid;
  place-items: center;
  font-weight: 600;
  font-size: 0.85rem;
}
a {
  color: var(--accent);
  font-size: 0.9rem;
}
form {
  margin: 0;
}
</style>
