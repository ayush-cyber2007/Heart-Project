# HEART Repository Guidelines

- **Runtime:** Zero-dependency Node.js (`server.js`) and Python 3.13+ (`server.py` + `db.py`).
- **Frontend:** Vanilla HTML/CSS/JS inside `public/` (`index.html`, `styles.css`, `i18n.js`, `heart3d.js`, `app.js`). Default UI language is English (`en`) with live `hinglish` support.
- **Security:** Never commit `.env`, `heart.db`, or `heart_store.json`.
- **Testing:** Run `python -m unittest tests/test_api.py -v` and `node --check server.js` before committing.
