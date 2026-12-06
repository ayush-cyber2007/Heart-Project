# Contributing to HEART

Thank you for helping improve **HEART**!

## Local Development

1. Clone the repository:
   ```bash
   git clone https://github.com/ayush-cyber2007/Heart-Project.git
   cd Heart-Project
   ```
2. Run either backend:
   - Node.js: `node server.js`
   - Python: `python server.py`
3. Open `http://127.0.0.1:8000`.

## Before Opening a Pull Request

- Keep **zero external runtime dependencies** in `server.js` and `server.py`.
- Keep all UI text crisp in English by default and update `public/i18n.js` for Hinglish parity.
- Ensure mobile (`375px`), tablet (`768px`), and desktop (`1440px`) layouts have zero horizontal overflow.
- Never commit `.env`, `heart.db`, or `heart_store.json`.
- Run both checks cleanly:
  ```bash
  node --check server.js
  python -m unittest tests/test_api.py -v
  ```
