# Keycloak setup za lokalni demo

Ovo je rucno podesavanje za lokalni razvoj. Docker Compose samo pokrece Keycloak servis, bez automatskog realm importa.

## Pokretanje

```bash
docker compose up -d keycloak
```

Admin konzola je na:

```text
http://localhost:8080
```

Demo admin podaci iz `.env.example`:

```text
admin / admin
```

## Realm

1. Otvori admin konzolu.
2. Kreiraj realm `attendance`.

## Client

1. U realmu `attendance` kreiraj client `attendance-frontend`.
2. Client neka bude OpenID Connect.
3. Za lokalni frontend dodaj valid redirect URI:

```text
http://localhost:5173/*
```

Za test telefonom u istoj mrezi dodaj i IP adresu laptopa, npr:

```text
http://192.168.1.25:5173/*
```

## Role

Dodaj realm ili client role:

- `employee`
- `student`

Backend kao employee prepoznaje i role:

- `teacher`
- `assistant`
- `demonstrator`

## Test korisnici

Kreiraj najmanje dva korisnika:

- test employee korisnik, npr. `teacher@example.edu`
- test student korisnik, npr. `student@example.edu`

Dodijeli im odgovarajuce role `employee` ili `student`.

## Backend env varijable

Za Docker demo:

```env
AUTH_ENABLED=false
KEYCLOAK_URL=http://keycloak:8080
KEYCLOAK_REALM=attendance
KEYCLOAK_CLIENT_ID=attendance-frontend
KEYCLOAK_ISSUER=http://localhost:8080/realms/attendance
KEYCLOAK_JWKS_URL=http://keycloak:8080/realms/attendance/protocol/openid-connect/certs
```

`KEYCLOAK_ISSUER` mora odgovarati issuer vrijednosti u tokenu. `KEYCLOAK_JWKS_URL` je adresa koju backend koristi za dohvat javnih kljuceva, pa u Docker mrezi ide preko `keycloak` servisa.

## AUTH_ENABLED

- `AUTH_ENABLED=false`: backend vraca demo korisnika na `GET /auth/me` i ne blokira postojece demo tokove.
- `AUTH_ENABLED=true`: `GET /auth/me` zahtijeva `Authorization: Bearer <access_token>`.

## Test /auth/me

Kada je auth ukljucen:

```bash
curl -H "Authorization: Bearer <ACCESS_TOKEN>" http://localhost:8000/auth/me
```

Kada je auth iskljucen:

```bash
curl http://localhost:8000/auth/me
```

## Sljedeci frontend korak

Frontend treba da doda login preko Keycloak-a, cuvanje access tokena i slanje `Authorization` headera prema backendu.
