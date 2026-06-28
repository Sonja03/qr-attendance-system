# EviDen — Korisnička dokumentacija

**EviDen** je web aplikacija za digitalnu evidenciju prisustva studenata putem QR kodova. Dostupna je na svim uređajima s web browserom — računaru i mobilnom telefonu.

---

## Dio A — Zaposleni

### A1. Prijava

1. Otvorite aplikaciju u browseru.
2. Sistem vas automatski preusmjerava na **Keycloak** stranicu za prijavu.
3. Unesite korisničko ime i lozinku institucijskog naloga, a zatim kliknite **Prijavi se**.
4. Nakon uspješne prijave otvarate se na početnu stranicu aplikacije.

---

### A2. Upload evidencione liste i kreiranje predmeta

Evidenciona lista je fajl koji sadrži **podatke o predmetu i popis studenata**. Uploadom se automatski kreira predmet u sistemu. Podržani formati su `.xlsx` i `.csv` — tipično izvještaji iz univerzitetskog informacionog sistema (npr. Moodle).

**Struktura fajla:**

Fajl ima dva dijela:

1. **Zaglavlje s metapodacima predmeta** — redovi s oznakama poput:
   - `Naziv predmeta`, `Šifra predmeta`, `Studijski program`
   - `Tip studija`, `Godina studija`, `Semestar`
   - `Oblik nastave` (Predavanja / Auditorne vježbe / Laboratorijske vježbe), `Grupa`

2. **Tabela studenata** — iza header reda s kolonama `Ime`, `Prezime`, `Broj indeksa` slijede redovi po jednom studentu.

> Email studenta se generira automatski na osnovu imena i prezimena — nije potrebna kolona Email u fajlu.

**Koraci:**

1. U bočnoj navigaciji odaberite **Upload**.
2. Kliknite na polje za odabir fajla i izaberite pripremljenu listu.
3. Kliknite **Uploaduj**.
4. Nakon uspješnog uploada sistem prikazuje naziv i šifru predmeta, studijski program, godinu, semestar, oblik nastave i broj uvezenih studenata.
5. Kliknite **Idi na predmet** da odmah otvorite stranicu kreiranog predmeta, ili **Upload novi predmet** za sljedeću listu.

---

### A3. Pregled predmeta

1. U navigaciji odaberite **Predmeti**.
2. Vidite kartice svih predmeta kreiranih iz uploadovanih lista.
3. Klikom na predmet otvarate stranicu s detaljima i listom sesija.

---

### A4. Kreiranje sesije

1. Na stranici predmeta kliknite **Nova sesija**.
2. Popunite formu:
   - **Tip aktivnosti** — Predavanja / Auditorne vježbe / Laboratorijske vježbe
   - **Datum** — datum održavanja
   - **Početak** i **Kraj** — termin (npr. 10:00–12:00)
   - **Broj grupe** — opcionalno, za vježbe s grupama
   - **Email predavača** — vaš institucijski email
3. Kliknite **Kreiraj sesiju**.
4. Sistem prikazuje potvrdu s podacima kreirane sesije i dugme **Aktiviraj sesiju**.

---

### A5. Aktivacija sesije i QR kod

1. Na ekranu potvrde kliknite **Aktiviraj sesiju**.
2. Otvara se stranica **Aktivna sesija** s QR kodom i informacijama o sesiji.
3. Prikažite QR kod studentima — projektorom, laptopom ili mobilnim telefonom.

QR kod se **automatski osvježava** u redovnim intervalima — svaki novi kod je kriptografski jedinstven i nadomješta prethodni. Studenti trebaju skenirati **trenutno prikazani** kod.

---

### A6. Praćenje prijava u realnom vremenu

1. Na stranici aktivne sesije kliknite **Pregled prijava** (gornji desni ugao).
2. Vidite tabelu svih studenata koji su se prijavili, s podacima:
   - ime i prezime, broj indeksa, email
   - tačno vrijeme prijave
   - IP adresa i uređaj s kojeg je skeniran QR kod

Osvježite stranicu da vidite nove prijave.

---

### A7. Brisanje sumnjivog unosa

1. U tabeli prijava pronađite unos koji želite ukloniti.
2. Kliknite dugme za brisanje pored unosa.
3. Sistem traži potvrdu, a zatim briše unos.

---

### A8. Zatvaranje sesije

1. Na stranici aktivne sesije kliknite **Zatvori sesiju**.
2. Nakon zatvaranja studenti više ne mogu evidentirati prisustvo za tu sesiju, čak ni s prethodno skeniranim QR kodom.
3. Sistem vas vraća na stranicu predmeta s ažuriranim popisom sesija.

> Zatvorena sesija se ne može ponovo aktivirati.

---

### A9. Analitika

1. U navigaciji odaberite **Analitika**.
2. Odaberite predmet.
3. Pregledajte statistiku prisustva — ukupan postotak, prikaz po studentu i sesiji.

---

### A10. Export izvještaja

1. U navigaciji odaberite **Export**.
2. Odaberite predmet i format izvještaja (Excel ili PDF).
3. Kliknite **Preuzmi** — fajl se preuzima na vaš uređaj.

---

## Dio B — Student

### B1. Skeniranje QR koda

1. Zaposleni prikazuje QR kod na predavanju ili vježbama.
2. Otvorite kameru mobilnog telefona i usmjerite je prema QR kodu.
3. Telefon prepoznaje kod i nudi link — kliknite ga da otvorite aplikaciju u browseru.

> QR kod važi ograničeno vrijeme i automatski se mijenja. Skenirajte **trenutno prikazani** kod — stariji kodovi neće biti prihvaćeni.

---

### B2. Prijava

1. Browser otvara stranicu evidencije i automatski vas preusmjerava na **Keycloak** login formu.
2. Unesite studentski **email** i **lozinku**, a zatim kliknite **Prijavi se**.
3. Sistem evidentira vaše prisustvo na osnovu upisanog emaila.

---

### B3. Potvrda

Nakon uspješne prijave prikazuje se zelena poruka:

> **Prisustvo evidentirano**

Stranica je gotova — možete je zatvoriti.

Ako se umjesto potvrde pojavi crvena poruka s greškom, uzroci mogu biti:

| Poruka | Uzrok |
|---|---|
| QR kod je istekao. Skenirajte novi kod. | Skenirali ste stari kod — sačekajte osvježavanje i skenirajte novi. |
| Već ste evidentirani na ovoj sesiji. | Prisustvo je već registrovano za ovu sesiju. |
| Niste student ovog predmeta. | Vaš nalog nije na popisu studenata ovog predmeta. |

---

### Napomene

- Svaki student može biti evidentiran **samo jednom** po sesiji — dupla prijava nije moguća.
- Nakon što zaposleni **zatvori sesiju**, prijava više nije moguća bez obzira na QR kod.
- Ako trebate promijeniti nalog, kliknite **Odjava i promijeni račun** na stranici evidencije.
- Aplikacija radi na svim modernim mobilnim browserima (Chrome, Safari, Firefox).
