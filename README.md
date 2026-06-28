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

## Pokretanje za demo sa telefonom

Na Windowsu najjednostavnije pokrenuti:

```powershell
.\scripts\start-dev.ps1 -Build
```

Skripta automatski pronalazi lokalnu Wi-Fi/LAN IPv4 adresu racunara, upisuje je u `.env` i pokrece Docker Compose. Aplikaciju na laptopu i telefonu otvarati preko iste HTTPS adrese koju skripta ispise, npr. `https://192.168.1.25`.

Nakon prvog pokretanja ili promjene Wi-Fi IP adrese, azurirati Keycloak redirect URI-jeve:

```bash
./infra/keycloak/keycloak-setup.sh
```

Javni ulaz za aplikaciju je nginx:

- Frontend: `https://<HOST_IP>`
- Backend kroz isti origin: `https://<HOST_IP>/...`
- Keycloak: `https://<HOST_IP>:8443`

Ne treba rucno mijenjati frontend API URL na `http://<HOST_IP>:8000`; frontend u Docker demo modu koristi isti HTTPS origin kao stranica.

Za provjeru deploymenta iz potpuno cistog stanja:

```powershell
docker compose down -v
.\scripts\start-dev.ps1 -Build
docker compose ps
```

Svi servisi treba da budu `healthy`: `postgres`, `keycloak`, `backend`, `frontend` i `nginx`.

## Demo podaci

Nakon pokretanja sistema demo bazu je moguce napuniti predavanjima, studentima, sesijama i prisustvima:

```powershell
.\scripts\seed-demo.ps1
```

Seed cita stvarne evidencione liste iz foldera `testfiles` (podrzan je i naziv `test_files` kroz env varijablu `DEMO_TEST_FILES_DIR`), ignorise fajl/predmet sa sifrom `2296`, kreira ostale predmete i studente istom logikom kao upload, pa za svaki predmet dodaje 5 zatvorenih sesija i 1 aktivnu sesiju sa demo prisustvima. Skripta brise prethodne seed sesije za te predmete prije ponovnog punjenja, pa se moze pokrenuti vise puta bez dupliranja sesija i prisustava.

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

## Test QR koda telefonom

Za skeniranje QR koda telefonom, telefon ne smije otvarati `localhost`, nego IP adresu laptopa u istoj Wi-Fi mrezi.

1. Pronaci lokalnu IP adresu laptopa, npr. `192.168.1.25`.
2. U `.env` podesiti fallback vrijednosti:

```bash
FRONTEND_URL=http://192.168.1.25:5173
VITE_API_URL=http://192.168.1.25:8000
```

3. Pokrenuti servise:

```bash
docker compose up -d --build
```

4. Telefon mora biti na istoj Wi-Fi mrezi.
5. Frontend otvoriti preko IP adrese laptopa, npr. `http://192.168.1.25:5173`, a ne preko `localhost`.
6. QR endpoint koristi `X-Frontend-Origin` header i automatski vraca `scan_url` sa tom istom adresom.
7. Ako header nije poslat, koristi se `FRONTEND_URL` iz `.env`.
8. Skenirani QR treba otvoriti link oblika `http://192.168.1.25:5173/scan?token=...`.

## Backend testovi

Sigurnosni testovi za QR evidenciju prisustva pokrecu se komandom:

```bash
pytest backend/tests
```

## Keycloak/OIDC auth

Backend podrzava osnovnu validaciju Keycloak access tokena. Lokalni demo ostaje kompatibilan jer je `AUTH_ENABLED=false` podrazumijevana vrijednost.

Glavne env varijable:

```env
AUTH_ENABLED=false
KEYCLOAK_URL=http://keycloak:8080
KEYCLOAK_REALM=attendance
KEYCLOAK_CLIENT_ID=attendance-frontend
KEYCLOAK_ISSUER=http://localhost:8080/realms/attendance
KEYCLOAK_JWKS_URL=http://keycloak:8080/realms/attendance/protocol/openid-connect/certs
```

Auth endpoint:

```bash
curl http://localhost:8000/auth/me
```

Rucno podesavanje Keycloak-a opisano je u `docs/keycloak-setup.md`.
