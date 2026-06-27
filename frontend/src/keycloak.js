import Keycloak from "keycloak-js";

function resolveKeycloakUrl() {
    const configuredUrl = import.meta.env.VITE_KEYCLOAK_URL?.trim();
    if (configuredUrl) {
        return configuredUrl.replace(/\/$/, "");
    }

    const { hostname } = window.location;
    if ((hostname === "localhost" || hostname === "127.0.0.1") && window.location.protocol !== "https:") {
        return "http://localhost:8080";
    }

    return `https://${hostname}:8443`;
}

export const keycloakUrl = resolveKeycloakUrl();

const keycloak = new Keycloak({
    url: keycloakUrl,
    realm: import.meta.env.VITE_KEYCLOAK_REALM,
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
});

export function initKeycloak() {
    return keycloak.init({
        onLoad: "login-required",
        checkLoginIframe: false,
        flow: "standard",
        pkceMethod: "S256",
    });
}

export async function isKeycloakReachable(timeoutMs = 3000) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(
            `${keycloakUrl}/realms/${import.meta.env.VITE_KEYCLOAK_REALM}/.well-known/openid-configuration`,
            { signal: controller.signal }
        );
        return response.ok;
    } catch {
        return false;
    } finally {
        clearTimeout(timeout);
    }
}

export default keycloak;
