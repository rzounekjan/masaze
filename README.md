# Masáže na Ládví | Václav a Honza

Moderní webová prezentace masérského a rehabilitačního studia v Praze 8 (OD Ládví) včetně všech 6 odborných článků a online rezervačního systému na 30 dní dopředu bez nutnosti přihlašování.

## Nasazení na GitHub Pages (`https://rzounekjan.github.io/masaze`)

1. Synchronizujte tento projekt z AI Studia do repozitáře **`rzounekjan/masaze`** (tím se nahraje složka `.github/workflows/deploy.yml`, upravený `vite.config.ts` i správné cesty k obrázkům).
2. V repozitáři `rzounekjan/masaze` otevřete **Settings → Pages → Build and deployment → Source** a zvolte **GitHub Actions**.
3. Workflow `Deploy Masáže na Ládví to GitHub Pages` se spustí automaticky po nahrání změn do větve `main` (nebo ručně v záložce **Actions → Run workflow**) a nasadí web na `https://rzounekjan.github.io/masaze/`.

## Rezervace bez přihlášení a automatické e-maily (`vimtolipnezty@gmail.com`)

- Klient vybere službu, maséra, den a hodinu a vyplní jen jednoduchý formulář (jméno, telefon, e-mail, případně poznámku). Přihlášení přes Google není potřeba.
- Termín se okamžitě uloží a zablokuje v kalendáři (Firebase Firestore), takže nedojde ke dvojí rezervaci stejné hodiny.
- E-mail se souhrnem termínu se odešle na **`vimtolipnezty@gmail.com`** i jako potvrzení na e-mail klienta:
  - Na **AI Studio / Cloud Run** přes server (`server.ts`), pokud v **Secrets** nastavíte `SMTP_USER` + `SMTP_PASS` (nebo `RESEND_API_KEY`).
  - Na **GitHub Pages** (nebo bez nastaveného SMTP) automaticky přes **FormSubmit** — při úplně první odeslané rezervaci přijde na `vimtolipnezty@gmail.com` jeden aktivační e-mail s odkazem, který stačí jednou kliknout a poté chodí všechny rezervace i potvrzení klientům automaticky.
