# Masáže na Ládví | Václav a Honza

Moderní webová prezentace masérského a rehabilitačního studia v Praze 8 (OD Ládví) včetně všech 6 odborných článků a online rezervačního systému na 30 dní dopředu (Firebase Firestore).

## Nasazení na GitHub Pages (`https://rzounekjan.github.io/masaze`)

1. Synchronizujte tento projekt z AI Studia do repozitáře **`rzounekjan/masaze`** (tím se nahraje složka `.github/workflows/deploy.yml`, upravený `vite.config.ts` i správné cesty k obrázkům).
2. V repozitáři `rzounekjan/masaze` otevřete **Settings → Pages → Build and deployment → Source** a zvolte **GitHub Actions**.
3. Workflow `Deploy Masáže na Ládví to GitHub Pages` se spustí automaticky po nahrání změn do větve `main` (nebo ručně v záložce **Actions → Run workflow**) a nasadí web na `https://rzounekjan.github.io/masaze/`.
4. Ve **Firebase Console** (projekt `ringed-marking-fz37z`) otevřete **Authentication → Settings → Authorized domains** a přidejte doménu `rzounekjan.github.io`, aby na GitHub Pages fungovalo přihlášení přes Google pro rezervace.

## Automatické e-mailové notifikace

- GitHub Pages umí hostovat pouze statický frontend (rezervace do Firebase Firestore tam fungují plně, ale neběží tam Node.js server `server.ts` pro odesílání SMTP/Resend e-mailů).
- Pro plný provoz včetně automatických e-mailů na `vimtolipnezty@gmail.com` a potvrzení klientům nasaďte aplikaci přes **AI Studio Publish (Cloud Run)** a v **Secrets** nastavte `SMTP_USER` + `SMTP_PASS` (nebo `RESEND_API_KEY`).
