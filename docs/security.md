# Sigurnosna dokumentacija — Sistem evidencije prisustva studenata

## 1. Autentifikacija i autorizacija

### 1.1 Identity provider — Keycloak

Sistem koristi **Keycloak** kao centralni identity provider, uz **OAuth 2.0 Authorization Code Flow** s **PKCE** (Proof Key for Code Exchange). Frontend (React/keycloak-js) inicijalizi OIDC sesiju putem `login-required` strategije — svaki neautentifikovani korisnik automatski se preusmjerava na Keycloak login stranicu.

Keycloak tokeni su **RS256** potpisani JWT-ovi. Backend validira token na sljedeći način:

1. Preuzima javni ključ sa JWKS endpointa (`/realms/{realm}/protocol/openid-connect/certs`).
2. Verifikuje potpis, rok važenja i `iss` (issuer) claim.
3. Provjerava da li token pripada ovoj aplikaciji — uspoređuje `aud`, `azp` i `resource_access` claims s konfiguriranim `KEYCLOAK_CLIENT_ID`.

### 1.2 Role-based access control

Sistem prepoznaje dvije kategorije korisnika:

| Kategorija | Keycloak role | Mogućnosti |
|---|---|---|
| **Zaposleni** | `employee`, `teacher`, `assistant`, `demonstrator` | Kreiranje/aktivacija/zatvaranje sesija, pregled prisustva, brisanje unosa |
| **Student** | `student` | Prijava prisustva skeniranjem QR koda |

Role se čitaju iz `realm_access.roles` i `resource_access.{client_id}.roles` claim-ova unutar tokena. Ekstrakcija podržava obje lokacije radi fleksibilnosti konfiguracije Keycloak klijenta.

Backend izlaže FastAPI dependency funkcije `require_employee` i `require_student` koje odbijaju zahtjeve s HTTP 403 ako korisnik nema odgovarajuću rolu.

### 1.3 Demo režim

Kada je `AUTH_ENABLED=false` (isključeno u produkciji), backend vraća fiksnog demo korisnika (`demo.employee@example.edu`, rola `employee`) bez validacije tokena. Ovaj mode je namijenjen isključivo lokalnom razvoju.

---

## 2. Sigurnost QR koda

### 2.1 Struktura QR tokena

QR token je **JWT potpisan algoritmom HS256** tajnim ključem (`JWT_SECRET`). Payload sadrži:

```json
{
  "session_id": 42,
  "course_id": 7,
  "type": "attendance_qr",
  "nonce": "<24-bajtna kriptografski slučajna vrijednost>",
  "exp": 1751000000
}
```

Polje `nonce` generiše se korištenjem `secrets.token_urlsafe(24)` (Python standardna biblioteka) i osigurava da su tokeni za istu sesiju generisani u različitim trenucima kriptografski različiti — čime se sprječava ponovna upotreba tokena iz prethodnog ciklusa osvježavanja.

Polje `type` fiksne vrijednosti `"attendance_qr"` sprječava da tokeni iz drugih dijelova sistema (npr. budući password-reset ili pozivni tokeni) budu prihvaćeni pri evidenciji prisustva.

### 2.2 Životni ciklus tokena

| Parametar | Default vrijednost | Konfiguracija |
|---|---|---|
| Trajanje (TTL) | 300 s | `QR_TOKEN_TTL_SECONDS` |
| Interval osvježavanja | 30 s | `QR_REFRESH_INTERVAL_SECONDS` |

Frontend periodično poziva `/sessions/{id}/qr` i prikazuje novi QR kod. Time se ograničava vremenski prozor u kojima je uhvaćeni token upotrebljiv.

QR token se može generisati **isključivo za sesije u statusu `ACTIVE`**. Zahtjev za generisanjem tokena za sesiju u statusu `CREATED` ili `CLOSED` vraća HTTP 400.

### 2.3 Pohrana hash vrijednosti tokena

U bazu podataka ne upisuje se sirovi JWT, već njegov **SHA-256 hash** (`token_hash` kolona u tabeli `attendance`). Time je moguća naknadna forenzička provjera koji je tačno token iskorišten pri prijavi, bez izlaganja tokena unutar baze.

---

## 3. Kontrola pristupa pri evidenciji prisustva

### 3.1 Redosljed validacije na `/attendance/check-in`

Svaki zahtjev prolazi kroz sljedeći niz provjera:

```
1. Verifikacija JWT potpisa i roka važenja
   → 401 ako token nije validan ili je istekao

2. Provjera polja "type" == "attendance_qr"
   → 401 ako tip ne odgovara

3. Provjera da su session_id i course_id validni integeri
   → 401 ako su podaci malformirani

4. Dohvat sesije iz baze po session_id
   → 404 ako sesija ne postoji

5. Provjera da course_id u tokenu odgovara course_id sesije
   → 401 ako postoji neslaganje (sprječava token-swap napad)

6. Provjera statusa sesije == ACTIVE
   → 400 ako sesija nije aktivna

7. Identifikacija studenta:
   - Ako postoji Keycloak token s rolom "student" → email iz Keycloak tokena
   - Inače → email iz tijela zahtjeva (vlastita prijava)

8. Provjera da student postoji u bazi
   → 404 ako student ne postoji

9. Provjera da student pripada predmetu (evidenciona lista)
   → 403 ako student nije upisan na predmet

10. Provjera duplog check-ina (aplikacijski nivo)
    → 409 ako je student već evidentiran

11. Upis u bazu (s UNIQUE constraintom na session_id + student_id)
    → 409 ako IntegrityError — race condition slučaj
```

### 3.2 Zaštita od duplog check-ina

Dupli check-in spriječen je na **dva nivoa**:

- **Aplikacijski nivo:** Eksplicitna provjera postojećeg unosa prije INSERT operacije, uz HTTP 409 odgovor.
- **Baza podataka:** `UNIQUE CONSTRAINT uq_attendance_session_id_student_id` na tabelî `attendance` garantuje jedinstvenost unosa čak i pri istovremenim zahtjevima (race condition). Baza odbacuje drugi INSERT s `IntegrityError`, koji backend pretvara u HTTP 409.

---

## 4. Audit log

Svaki uspješan check-in bilježi sljedeće podatke u tabeli `attendance`:

| Kolona | Opis |
|---|---|
| `check_in_time` | Tačno UTC vrijeme prijave (timezone-aware) |
| `ip_address` | IPv4/IPv6 adresa s koje je zahtjev stigao |
| `user_agent` | `User-Agent` zaglavlje (informacija o uređaju i browseru) |
| `token_hash` | SHA-256 hash iskorištenog QR tokena |
| `suspicious` | Boolean zastavica za ručno označavanje sumnjivog unosa |

Zaposleni može pregledati sve prijave za sesiju putem `/sessions/{id}/attendance` endpointa, koji vraća kompletnu listu s navedenim audit podacima. Sumnjivi unos može se ukloniti putem `DELETE /attendance/{id}`.

---

## 5. Testirani scenariji zloupotrebe

### 5.1 Istekao token

**Scenarij:** Student pokušava skenirati QR kod koji je istekao (stariji od `QR_TOKEN_TTL_SECONDS` sekundi).

**Mehanizam zaštite:** `PyJWT` biblioteka provjerava `exp` claim pri dekodiranju. Ako je token istekao, baca se `jwt.ExpiredSignatureError`.

**Odgovor:** `HTTP 401` — `"QR token je istekao."`

---

### 5.2 Dupli check-in

**Scenarij:** Student pokušava skenirati QR kod koji je već jednom iskoristio u istoj sesiji.

**Mehanizam zaštite:** Aplikacijska provjera dohvata prethodni unos; u slučaju race conditiona, baza odbacuje duplikat putem UNIQUE constrainta.

**Odgovor:** `HTTP 409` — `"Student je vec evidentiran za ovu sesiju."`

---

### 5.3 Skeniranje u zatvorenoj ili neaktivnoj sesiji

**Scenarij:** Student skenira QR kod koji je generisan dok je sesija bila aktivna, ali je sesija u međuvremenu zatvorena.

**Mehanizam zaštite:** Status sesije provjerava se u realnom vremenu pri svakom check-in zahtjevu — ne pri generisanju tokena. Sesija u statusu `CREATED` ili `CLOSED` blokira prijavu bez obzira na valjanost tokena.

**Odgovor:** `HTTP 400` — `"Sesija nije aktivna."`

---

### 5.4 Student koji nije upisan na predmet

**Scenarij:** Korisnik pokušava evidentirati prisustvo za predmet na koji nije upisan (npr. skenira QR sa sesije drugog odsjeka).

**Mehanizam zaštite:** Provjera `student_belongs_to_course` konzultuje tabelu `course_students` — relacija student↔predmet mora eksplicitno postajati. Email koji nije u evidencionoj listi odbija se bez otkrivanja detalja o predmetu ili sesiji.

**Odgovor:** `HTTP 403` — `"Student nije na ovom predmetu."`

---

### 5.5 Istovremene prijave s istim tokenom (race condition)

**Scenarij:** Student (ili napadač) šalje više identičnih check-in zahtjeva istovremeno, pokušavajući zaobići aplikacijsku provjeru duplikata.

**Mehanizam zaštite:** Čak i ako obje aplikacijske provjere prođu paralelno, samo jedan INSERT može uspjeti zbog `UNIQUE CONSTRAINT` na nivou baze. Drugi zahtjev dobija `IntegrityError` koji se hvata i konvertuje u HTTP 409. Oba nivoa zaštite zajedno čine sistem otpornim na race condition.

**Odgovor:** `HTTP 409` — `"Student je vec evidentiran za ovu sesiju."`

---

## 6. Sigurnost transportnog sloja

Sve komunikacije između klijenta i servera odvijaju se isključivo putem **HTTPS** (TLS 1.2/1.3). Nginx reverse proxy terminira TLS i prosljeđuje zahtjeve backend i Keycloak servisima putem interne Docker mreže (HTTP). Certifikat za lokalne instalacije generiše se automatski pri pokretanju nginx kontejnera i sadrži `SubjectAltName` za lokalnu IP adresu.

Frontend koristi `window.isSecureContext` provjeru pri pokretanju — ako aplikacija nije otvorena u sigurnom kontekstu, Keycloak inicijalizacija se ne pokušava i korisniku se prikazuje uputa za HTTPS pristup.
