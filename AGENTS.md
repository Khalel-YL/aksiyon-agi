# Aksiyon Ağı — Project Rules

## Git Auto-Commit & Push Rule

After every completed and error-free code change in this repository (once typechecks/lints pass with zero errors):

1. Verify that `.env` files (such as `.env` and `mobil/.env`) are **never** modified, tracked, or staged (verify with `git status` before committing; unstage immediately if any `.env*` file ever appears).
2. Run from the repository root (`c:\Users\Halit\Desktop\aksiyon-agi`):
   ```bash
   git add .
   git commit -m "<short Turkish summary>"
   git push origin main
   ```
3. Use a concise, descriptive Turkish commit message summarizing the completed change.
