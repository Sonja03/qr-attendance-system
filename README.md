# Sistem evidencije prisustva putem QR koda

Početna struktura aplikacije za evidenciju prisustva studenata pomoću QR koda.

## Tehnologije

- Backend: Python FastAPI
- Frontend: React + Vite
- Baza: PostgreSQL
- Auth: Keycloak OAuth2/OIDC
- Deployment: Docker Compose

## Struktura

- `backend/app` - FastAPI aplikacija i domenski moduli
- `backend/tests` - testovi za backend
- `backend/scripts` - pomoćne skripte
- `frontend` - React + Vite aplikacija
- `docs` - dokumentacija projekta
- `infra/keycloak` - konfiguracija za Keycloak
- `infra/nginx` - konfiguracija za Nginx

## Lokalno pokretanje

Kopirati `.env.example` u `.env` i prilagoditi vrijednosti po potrebi.

```bash
docker compose up --build
```

## Pokretanje preko Docker Compose

Za lokalno pokretanje svih servisa:

```bash
docker compose up --build
```

Adrese servisa:

- Backend: http://localhost:8000
- Backend docs: http://localhost:8000/docs
- Frontend: http://localhost:5173
- Keycloak: http://localhost:8080
