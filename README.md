# Masáže na Ládví | Václav a Honza

Moderní webová prezentace masérského a rehabilitačního studia v Praze 8 (OD Ládví) včetně všech 6 odborných článků a online rezervačního systému na 30 dní dopředu bez nutnosti přihlašování.

## Nasazení na GitHub Pages (`https://rzounekjan.github.io/masaze`)

1. Synchronizujte tento projekt z AI Studia do repozitáře **`rzounekjan/masaze`** (tím se nahraje složka `.github/workflows/deploy.yml`, upravený `vite.config.ts` i správné cesty k obrázkům).
2. V repozitáři `rzounekjan/masaze` otevřete **Settings → Pages → Build and deployment → Source** a zvolte **GitHub Actions**.
3. Workflow `Deploy Masáže na Ládví to GitHub Pages` se spustí automaticky po nahrání změn do větve `main` (nebo ručně v záložce **Actions → Run workflow**) a nasadí web na `https://rzounekjan.github.io/masaze/`.

## Spolehlivé automatické e-maily (`vimtolipnezty@gmail.com` + klient)

Termín se vždy ihned zapíše do sdíleného kalendáře (Firebase Firestore). Pro 100% spolehlivé automatické odesílání e-mailů ze statického GitHub Pages máte dvě jednoduché možnosti:

### Možnost A — Plné e-maily studiu i klientovi (doporučeno)
1. V AI Studiu nastavte v **Secrets**:
   - `SMTP_USER` = `vimtolipnezty@gmail.com`
   - `SMTP_PASS` = 16místné **Heslo aplikace** z Google účtu (Zabezpečení → Dvoufázové ověření → Hesla aplikací)
2. Klikněte v AI Studiu na **Publish** (tím vznikne veřejná URL backendu `https://....run.app`).
3. V repozitáři `rzounekjan/masaze` přidejte v **Settings → Secrets and variables → Actions → Variables** proměnnou `VITE_BOOKING_API_URL` s touto adresou.

### Možnost B — Rychlý bezplatný klíč jen pro GitHub Pages (Web3Forms)
1. Na [web3forms.com](https://web3forms.com/) zadejte `vimtolipnezty@gmail.com` a zdarma získejte `Access Key`.
2. V repozitáři `rzounekjan/masaze` přidejte v **Settings → Secrets and variables → Actions → Variables** proměnnou `VITE_WEB3FORMS_ACCESS_KEY` s tímto klíčem a spusťte deploy.
