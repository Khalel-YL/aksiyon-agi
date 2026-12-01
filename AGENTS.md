# Aksiyon Ağı — Project Rules

## Automatic Handoff Log (`SON_DEGISIKLIK.md`) & Git Auto-Commit / Push Rule

After every completed and verified code change in this repository (once typechecks/lints such as `npx tsc --noEmit` pass with zero errors):

1. **Secret & `.env` Protection:**
   - Never include, stage, modify, or read `.env` or `mobil/.env` values into `SON_DEGISIKLIK.md` or Git.
   - Always verify with `git status` before committing; unstage immediately if any `.env*` file ever appears.

2. **Overwrite `SON_DEGISIKLIK.md` (Before Committing & Pushing):**
   - Overwrite (never append to) the root-level file `c:\Users\Halit\Desktop\aksiyon-agi\SON_DEGISIKLIK.md` with these exact sections in Turkish:
     - **Tarih ve Özet:** Bu görevde yapılan tüm değişikliklerin net Türkçe özeti (kullanıcıya verilen nihai yanıtla uyumlu).
     - **Doğrulama:** Çalıştırılan `npx tsc --noEmit` veya diğer kontrollerin sonucu.
     - **Değişen Dosyalar:** Değiştirilen / eklenen dosyaların kısa listesi.
     - **Code Diff:** Değişikliklerin tam git diff çıktısı (` ```diff ` kod bloğu içinde); dosyanın kompakt kalması ve hiçbir gizli bilgi sızdırmaması için `package-lock.json`, `SON_DEGISIKLIK.md` ve tüm `.env` dosyaları hariç tutulmalıdır:
       ```bash
       git diff -- . ':!**/package-lock.json' ':!SON_DEGISIKLIK.md' ':!**/.env'
       ```

3. **Auto-Commit & Push Together:**
   - Run from the repository root (`c:\Users\Halit\Desktop\aksiyon-agi`):
     ```bash
     git add .
     git commit -m "<short Turkish summary>"
     git push origin main
     ```
   - Use a concise, descriptive Turkish commit message so `SON_DEGISIKLIK.md` is always pushed together with the code.
